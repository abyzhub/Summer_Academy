import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getWorksheetDefinitionById, evaluateWorksheetAttempt } from "@/lib/worksheet-loader";
import { classifyQuestionDomains } from "@/lib/learning-engine";
import { getCurriculumSkillById } from "@/lib/curriculum/CurriculumMap";
import { updateDomainAnalyticsForAttempt, DomainAttemptStats } from "@/repositories/analytics.repository";
import { normalizeSection } from "@/lib/worksheet-normalizer";
import { buildSolutions } from "@/lib/worksheet-public";
import { gradeSubjectiveAnswersWithAI } from "@/lib/services/answer-grader.service";
import {
  QuestionDefinition,
  SectionSubject,
  StudentAnswersMap,
  WorksheetDefinition,
} from "@/types/worksheet.types";

export class WorksheetNotFoundError extends Error {
  constructor(message = "Worksheet not found") {
    super(message);
    this.name = "WorksheetNotFoundError";
  }
}

export class StudentNotFoundError extends Error {
  constructor(message = "Student not found") {
    super(message);
    this.name = "StudentNotFoundError";
  }
}

const MAX_ELAPSED_SECONDS = 24 * 60 * 60;
// How strongly one attempt moves a skill's proficiency towards that attempt's accuracy
const SKILL_LEARNING_RATE = 0.3;

const DOMAIN_SKILL_CATEGORY: Record<string, string> = {
  Maths: "Math",
  "Long Division": "Math",
  Fractions: "Math",
  Decimals: "Math",
  Grammar: "English",
  Spelling: "English",
  Vocabulary: "English",
  Reading: "English",
  Inference: "English",
  Writing: "English",
  Geography: "Science",
};

export async function getWorksheets() {
  return prisma.worksheet.findMany({
    where: { archived: false },
    include: {
      questions: true,
      attempts: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

/** Worksheets a given student can see: their grade, not archived, and not assigned to a sibling. */
export async function getWorksheetsForStudent(student: { id: string; grade: string }) {
  return prisma.worksheet.findMany({
    where: {
      gradeLevel: student.grade,
      archived: false,
      OR: [{ assignedStudentId: null }, { assignedStudentId: student.id }],
    },
    include: {
      questions: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

function parseJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function parseJsonArray(raw: string | null | undefined): unknown[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface GradableWorksheet {
  definition: WorksheetDefinition;
  rubric: Record<string, unknown>;
  answerKey: Record<string, unknown>;
}

/** Converts a parent-built (database) worksheet into the same section format the JSON/AI worksheets use. */
function dbWorksheetToDefinition(ws: {
  id: string;
  title: string;
  description: string | null;
  gradeLevel: string;
  subject: string;
  questions: Array<{ id: string; text: string; type: string; options: string; correctAnswer: string; points: number }>;
}): WorksheetDefinition {
  const sectionId = "sec_default";
  const questions: QuestionDefinition[] = ws.questions.map((q) => {
    const base = { id: q.id, sectionId, text: q.text, points: q.points };
    const options = parseJsonArray(q.options).map(String).filter(Boolean);

    if (q.type === "MULTIPLE_CHOICE" && options.length > 0) {
      return { ...base, type: "MULTIPLE_CHOICE", options, correctAnswer: q.correctAnswer };
    }
    if (q.type === "NUMBER_INPUT") {
      return { ...base, type: "NUMBER_INPUT", correctAnswer: q.correctAnswer };
    }
    // "INPUT" (free text answer) and anything else become a single-blank fill-in question
    return {
      ...base,
      type: "FILL_IN_BLANK",
      template: "[blank1]",
      blanks: [{ id: "blank1", correctAnswer: q.correctAnswer }],
    };
  });

  return {
    id: ws.id,
    title: ws.title,
    description: ws.description || "",
    gradeLevel: ws.gradeLevel,
    subject: ws.subject,
    sections: [{ id: sectionId, title: "Questions", subject: ws.subject as SectionSubject, questions }],
  };
}

/**
 * Loads a worksheet with its full answer key for grading.
 * Students only get worksheets that are published (approved, not archived) and meant for them.
 */
async function getGradableWorksheet(
  id: string,
  opts: { studentId?: string; includeUnpublished?: boolean } = {}
): Promise<GradableWorksheet | null> {
  const dbRow = await prisma.worksheet.findUnique({
    where: { id },
    include: { questions: true },
  });

  if (!opts.includeUnpublished && dbRow) {
    if (dbRow.archived) return null;
    if (dbRow.assignedStudentId && opts.studentId && dbRow.assignedStudentId !== opts.studentId) return null;
  }

  // 1. Static JSON definition
  const jsonWs = getWorksheetDefinitionById(id);
  if (jsonWs) {
    return {
      definition: { ...jsonWs, sections: jsonWs.sections.map((s) => normalizeSection(s)) },
      rubric: {},
      answerKey: {},
    };
  }

  // 2. AI generated worksheet
  const aiWs = await prisma.aIWorksheet.findUnique({ where: { id } });
  if (aiWs) {
    if (!opts.includeUnpublished) {
      if (aiWs.status !== "APPROVED") return null;
      if (opts.studentId && aiWs.studentId !== opts.studentId) return null;
    }

    const payload = parseJsonObject(aiWs.jsonDefinition);
    // Prefer the dedicated column, but fall back to the payload copy if the column is missing or corrupt
    const answerKey = { ...(payload.answerKey as Record<string, unknown>), ...parseJsonObject(aiWs.answerKey) };
    const rubric = { ...(payload.rubric as Record<string, unknown>), ...parseJsonObject(aiWs.rubric) };
    const explanations = { ...(payload.explanation as Record<string, string>), ...parseJsonObject(aiWs.explanation) } as Record<string, string>;

    if (Array.isArray(payload.sections)) {
      const sections = (payload.sections as Record<string, unknown>[]).map((s) => {
        const normalized = normalizeSection(s, answerKey) as unknown as WorksheetDefinition["sections"][number];
        return {
          ...normalized,
          questions: normalized.questions.map((q) => ({
            ...q,
            points: typeof q.points === "number" && q.points > 0 ? q.points : 10,
            explanation: q.explanation || explanations[q.id],
          })) as QuestionDefinition[],
        };
      });
      return {
        definition: {
          id: aiWs.id,
          title: aiWs.title || String(payload.title || ""),
          description: aiWs.description || String(payload.description || ""),
          gradeLevel: aiWs.gradeLevel || String(payload.gradeLevel || ""),
          subject: aiWs.subject || String(payload.subject || ""),
          sections,
        },
        rubric,
        answerKey,
      };
    }
  }

  // 3. Parent-built worksheet stored in the database
  if (dbRow) {
    return { definition: dbWorksheetToDefinition(dbRow), rubric: {}, answerKey: {} };
  }

  return null;
}

/** Full worksheet definition (including answers) — server-side use only; strip with toPublicSections before sending to a client. */
export async function getWorksheetById(id: string, opts: { studentId?: string; includeUnpublished?: boolean } = {}) {
  const gradable = await getGradableWorksheet(id, opts);
  return gradable?.definition ?? null;
}

type EvalResult = ReturnType<typeof evaluateWorksheetAttempt>;

/** Replaces local word-count grades for subjective questions with AI rubric grades and recomputes totals. */
function applySubjectiveOverrides(
  definition: WorksheetDefinition,
  evalResult: EvalResult,
  overrides: Record<string, { isCorrect: boolean; pointsEarned: number; feedback: string }>
): EvalResult {
  if (Object.keys(overrides).length === 0) return evalResult;

  const questionResults = { ...evalResult.questionResults };
  Object.entries(overrides).forEach(([qId, res]) => {
    if (questionResults[qId]) questionResults[qId] = res;
  });

  let totalScore = 0;
  let totalPointsEarned = 0;
  const sectionScores = definition.sections.map((sec) => {
    let score = 0;
    let pointsEarned = 0;
    let maxPoints = 0;
    for (const q of sec.questions) {
      const r = questionResults[q.id];
      maxPoints += q.points;
      if (r?.isCorrect) score += 1;
      pointsEarned += r?.pointsEarned || 0;
    }
    totalScore += score;
    totalPointsEarned += pointsEarned;
    return { sectionId: sec.id, title: sec.title, subject: sec.subject, score, totalQuestions: sec.questions.length, pointsEarned, maxPoints };
  });

  return { ...evalResult, totalScore, totalPointsEarned, sectionScores, questionResults };
}

function buildDomainStats(definition: WorksheetDefinition, evalResult: EvalResult, elapsedTime: number): DomainAttemptStats {
  const domainStats: DomainAttemptStats = {};
  const questionCount = evalResult.totalQuestions || 1;
  const timePerQuestion = Math.round(elapsedTime / questionCount);

  definition.sections.forEach((sec) => {
    sec.questions.forEach((q) => {
      const qRes = evalResult.questionResults[q.id];
      const isCorrect = qRes?.isCorrect || false;
      const points = qRes?.pointsEarned || 0;

      classifyQuestionDomains(sec.title, sec.subject, q.text, q.type).forEach((dom) => {
        if (!domainStats[dom]) {
          domainStats[dom] = { totalQuestions: 0, correctCount: 0, pointsEarned: 0, timeSeconds: 0 };
        }
        domainStats[dom].totalQuestions += 1;
        if (isCorrect) domainStats[dom].correctCount += 1;
        domainStats[dom].pointsEarned += points;
        domainStats[dom].timeSeconds += timePerQuestion;
      });
    });
  });

  return domainStats;
}

/** Rebuilds the response for an attempt that was already recorded (duplicate submit / retried request). */
async function buildResultForExistingAttempt(attemptId: string) {
  const attempt = await prisma.worksheetAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: { student: true },
  });
  const gradable = await getGradableWorksheet(attempt.worksheetId, { includeUnpublished: true });
  const answersMap: StudentAnswersMap = {};
  parseJsonArray(attempt.answersJson).forEach((item) => {
    const a = item as { questionId?: string; value?: unknown };
    if (a.questionId) answersMap[a.questionId] = a.value;
  });
  const evalResult = gradable ? evaluateWorksheetAttempt(gradable.definition, answersMap) : null;

  return {
    attempt,
    score: attempt.score,
    totalQuestions: attempt.totalQuestions,
    pointsEarned: attempt.pointsEarned,
    xpAwarded: 0,
    previousXP: attempt.student.totalXP,
    newXP: attempt.student.totalXP,
    badgesEarnedCount: 0,
    sectionScores: evalResult?.sectionScores,
    questionResults: evalResult?.questionResults,
    solutions: gradable ? buildSolutions(gradable.definition.sections) : {},
  };
}

export async function submitWorksheetAttempt(params: {
  studentId: string;
  worksheetId: string;
  answers: { questionId: string; value: unknown }[];
  elapsedTime?: number;
  submissionId?: string;
}) {
  const { studentId, worksheetId, answers: submittedAnswers, submissionId } = params;
  const elapsedTime = Math.min(MAX_ELAPSED_SECONDS, Math.max(0, Math.round(Number(params.elapsedTime) || 0)));

  // Idempotency: a retried or double-clicked submit returns the original result instead of a second attempt
  if (submissionId) {
    const existing = await prisma.worksheetAttempt.findUnique({ where: { submissionId } });
    if (existing) return buildResultForExistingAttempt(existing.id);
  }

  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) throw new StudentNotFoundError();

  const gradable = await getGradableWorksheet(worksheetId, { studentId });
  if (!gradable) throw new WorksheetNotFoundError();
  const { definition } = gradable;

  const answersMap: StudentAnswersMap = {};
  submittedAnswers.forEach((sa) => {
    answersMap[sa.questionId] = sa.value;
  });

  // Objective questions are graded locally; subjective ones by the AI rubric grader when configured
  let evalResult = evaluateWorksheetAttempt(definition, answersMap);
  const aiGrades = await gradeSubjectiveAnswersWithAI({
    studentId,
    questions: definition.sections.flatMap((s) => s.questions),
    submittedAnswers: answersMap,
    rubric: gradable.rubric,
    answerKey: gradable.answerKey,
  });
  evalResult = applySubjectiveOverrides(definition, evalResult, aiGrades);

  const domainStats = buildDomainStats(definition, evalResult, elapsedTime);
  const accuracy = evalResult.totalQuestions > 0 ? (evalResult.totalScore / evalResult.totalQuestions) * 100 : 0;

  try {
    return await prisma.$transaction(async (tx) => {
      // Retakes only earn XP for improving on the best previous score, so XP can't be farmed
      const previousBest = await tx.worksheetAttempt.aggregate({
        where: { studentId, worksheetId },
        _max: { pointsEarned: true },
        _count: true,
      });
      const bestPoints = previousBest._count > 0 ? previousBest._max.pointsEarned ?? 0 : null;
      const xpAwarded = bestPoints === null
        ? evalResult.totalPointsEarned
        : Math.max(0, evalResult.totalPointsEarned - bestPoints);

      const attempt = await tx.worksheetAttempt.create({
        data: {
          studentId,
          worksheetId,
          score: evalResult.totalScore,
          totalQuestions: evalResult.totalQuestions,
          pointsEarned: evalResult.totalPointsEarned,
          elapsedTime,
          submissionId: submissionId || null,
          answersJson: JSON.stringify(submittedAnswers),
        },
      });

      await updateDomainAnalyticsForAttempt(tx, studentId, domainStats);

      // The worksheet is finished, so its in-progress draft is no longer needed
      await tx.worksheetDraft.deleteMany({ where: { studentId, worksheetId } });

      const currentStudent = await tx.student.findUniqueOrThrow({
        where: { id: studentId },
        include: { badges: true },
      });
      const newXP = currentStudent.totalXP + xpAwarded;

      if (xpAwarded > 0) {
        await tx.xPEvent.create({
          data: {
            studentId,
            amount: xpAwarded,
            description: `${bestPoints === null ? "Completed" : "Improved on"} worksheet: ${definition.title}`,
          },
        });
      }

      // Update skill progress only for the skill categories this worksheet actually covered,
      // moving proficiency towards this attempt's accuracy (so it can go down as well as up)
      const categoryStats: Record<string, { total: number; correct: number }> = {};
      Object.entries(domainStats).forEach(([domain, stats]) => {
        const category = DOMAIN_SKILL_CATEGORY[domain];
        if (!category) return;
        categoryStats[category] = categoryStats[category] || { total: 0, correct: 0 };
        categoryStats[category].total += stats.totalQuestions;
        categoryStats[category].correct += stats.correctCount;
      });

      const skills = await tx.skill.findMany({
        where: { gradeLevel: currentStudent.grade, category: { in: Object.keys(categoryStats) } },
      });

      for (const skill of skills) {
        const stats = categoryStats[skill.category];
        const categoryAccuracy = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
        const existingProgress = await tx.skillProgress.findUnique({
          where: { studentId_skillId: { studentId, skillId: skill.id } },
        });
        const previous = existingProgress?.proficiency ?? 0;
        const proficiency = Math.round(Math.min(100, Math.max(0, previous + (categoryAccuracy - previous) * SKILL_LEARNING_RATE)) * 10) / 10;

        await tx.skillProgress.upsert({
          where: { studentId_skillId: { studentId, skillId: skill.id } },
          update: { proficiency },
          create: { studentId, skillId: skill.id, proficiency },
        });
      }

      // Check badges
      const newBadgesToConnect: string[] = [];
      const currentBadgeNames = currentStudent.badges.map((b) => b.name);

      if (evalResult.totalQuestions > 0 && accuracy === 100 && !currentBadgeNames.includes("Perfect Score")) {
        const badge = await tx.badge.findUnique({ where: { name: "Perfect Score" } });
        if (badge) newBadgesToConnect.push(badge.id);
      }

      const thresholdBadges = await tx.badge.findMany({
        where: {
          xpThreshold: { gt: 0, lte: newXP },
          id: { notIn: currentStudent.badges.map((b) => b.id).concat(newBadgesToConnect) },
        },
      });
      thresholdBadges.forEach((tb) => newBadgesToConnect.push(tb.id));

      // Curriculum progression: sections that targeted a curriculum skill and were mastered mark it completed
      const completedConcepts = new Set<string>(parseJsonArray(currentStudent.completedConcepts).map(String));
      const conceptsBefore = completedConcepts.size;
      definition.sections.forEach((sec) => {
        const skillId = (sec as { curriculumSkillId?: string }).curriculumSkillId;
        const skill = skillId ? getCurriculumSkillById(skillId) : undefined;
        const secScore = evalResult.sectionScores.find((ss) => ss.sectionId === sec.id);
        if (!skill || !secScore || secScore.totalQuestions === 0) return;
        const secAccuracy = (secScore.score / secScore.totalQuestions) * 100;
        if (secAccuracy >= skill.estimatedMasteryThreshold) completedConcepts.add(skill.id);
      });

      await tx.student.update({
        where: { id: studentId },
        data: {
          totalXP: newXP,
          badges: { connect: newBadgesToConnect.map((id) => ({ id })) },
          ...(completedConcepts.size > conceptsBefore ? { completedConcepts: JSON.stringify([...completedConcepts]) } : {}),
        },
      });

      return {
        attempt,
        score: evalResult.totalScore,
        totalQuestions: evalResult.totalQuestions,
        pointsEarned: evalResult.totalPointsEarned,
        xpAwarded,
        previousXP: currentStudent.totalXP,
        newXP,
        badgesEarnedCount: newBadgesToConnect.length,
        sectionScores: evalResult.sectionScores,
        questionResults: evalResult.questionResults,
        solutions: buildSolutions(definition.sections),
      };
    });
  } catch (err) {
    // A concurrent duplicate submit won the race on the unique submissionId
    if (submissionId && err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const existing = await prisma.worksheetAttempt.findUnique({ where: { submissionId } });
      if (existing) return buildResultForExistingAttempt(existing.id);
    }
    throw err;
  }
}

/** Re-grades a stored attempt for the review screen. */
export async function getAttemptReview(attempt: { worksheetId: string; answersJson: string | null }) {
  const gradable = await getGradableWorksheet(attempt.worksheetId, { includeUnpublished: true });
  if (!gradable) return null;

  const answersMap: StudentAnswersMap = {};
  parseJsonArray(attempt.answersJson).forEach((item) => {
    const a = item as { questionId?: string; value?: unknown };
    if (a.questionId) answersMap[a.questionId] = a.value;
  });

  const evalResult = evaluateWorksheetAttempt(gradable.definition, answersMap);
  return {
    answers: answersMap,
    sectionScores: evalResult.sectionScores,
    questionResults: evalResult.questionResults,
    solutions: buildSolutions(gradable.definition.sections),
  };
}

export async function createWorksheet(data: {
  title: string;
  description?: string;
  gradeLevel: string;
  subject: string;
  questions: {
    text: string;
    type: string;
    options: string[];
    correctAnswer: string;
    points: number;
  }[];
}) {
  return prisma.worksheet.create({
    data: {
      title: data.title,
      description: data.description,
      gradeLevel: data.gradeLevel,
      subject: data.subject,
      questions: {
        create: data.questions.map((q) => ({
          text: q.text,
          type: q.type,
          options: JSON.stringify(q.type === "MULTIPLE_CHOICE" ? q.options : []),
          correctAnswer: q.correctAnswer,
          points: q.points,
        })),
      },
    },
    include: {
      questions: true,
    },
  });
}

/**
 * Archives (soft-deletes) a worksheet: students no longer see it, but attempt history, XP and
 * analytics stay consistent. Returns null when the worksheet doesn't exist.
 */
export async function deleteWorksheet(id: string) {
  const existing = await prisma.worksheet.findUnique({ where: { id } });
  if (!existing) return null;
  return prisma.worksheet.update({
    where: { id },
    data: { archived: true },
  });
}

/** Lightweight attempt timestamps for the activity heatmap. */
export async function getAttemptsSince(since: Date) {
  return prisma.worksheetAttempt.findMany({
    where: { completedAt: { gte: since } },
    select: { completedAt: true, score: true, totalQuestions: true },
  });
}

export async function getRecentAttempts(take = 10) {
  return prisma.worksheetAttempt.findMany({
    include: {
      student: true,
      worksheet: true,
    },
    orderBy: {
      completedAt: "desc",
    },
    take,
  });
}
