import { Prisma, Skill, StudentSkill } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CUSTOM_FRAMEWORK_ID, SUBJECTS, Subject, resolveFrameworkId } from "@/lib/curriculum/frameworks";
import { WorksheetDefinition } from "@/types/worksheet.types";

type Db = Prisma.TransactionClient | typeof prisma;

// Mastery is judged on the most recent answers for a skill and needs a minimum sample,
// so a single short section can't prove (or disprove) mastery on its own
export const MASTERY_WINDOW = 8;
export const MIN_QUESTIONS_FOR_MASTERY = 4;

export type SkillStatus = "LEARNING" | "MASTERED" | "PAUSED";

export interface StudentSkillView {
  id: string; // StudentSkill id
  skillId: string;
  name: string;
  subject: string;
  description: string;
  gradeLevel: string;
  difficulty: number;
  masteryThreshold: number;
  status: SkillStatus;
  focus: boolean;
  addedBy: "BASELINE" | "PARENT";
  isCustom: boolean;
  recentCorrect: number;
  recentTotal: number;
  recentPct: number | null;
  questionsAttempted: number;
  prerequisitesMet: boolean;
  isNext: boolean; // The skill the next AI worksheet will teach in this subject
}

export function parsePrerequisites(skill: Pick<Skill, "prerequisites">): string[] {
  try {
    const parsed = JSON.parse(skill.prerequisites);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function recentStats(recentResults: string) {
  const recentTotal = recentResults.length;
  const recentCorrect = recentResults.split("").filter((r) => r === "1").length;
  return { recentTotal, recentCorrect, recentPct: recentTotal > 0 ? Math.round((recentCorrect / recentTotal) * 100) : null };
}

/**
 * Gives a student their framework + grade baseline skills (idempotent). Runs when profiles are created,
 * when the grade changes, and lazily before skills are read, so existing students are always populated.
 */
export async function syncBaselineSkills(db: Db, studentId: string) {
  const student = await db.student.findUnique({ where: { id: studentId } });
  if (!student) return;

  const baseline = await db.skill.findMany({
    where: { framework: resolveFrameworkId(student), gradeLevel: student.grade, source: "STANDARD" },
    select: { id: true },
  });
  if (baseline.length === 0) return;

  const existing = await db.studentSkill.findMany({ where: { studentId }, select: { skillId: true } });
  const have = new Set(existing.map((e) => e.skillId));
  const missing = baseline.filter((s) => !have.has(s.id));
  if (missing.length > 0) {
    await db.studentSkill.createMany({
      data: missing.map((s) => ({ studentId, skillId: s.id, addedBy: "BASELINE" })),
    });
  }
}

/**
 * Pauses unmastered baseline skills from a previous grade after a grade change
 * (progress is kept, and parents can resume them).
 */
export async function pauseOtherGradeBaselines(db: Db, studentId: string, grade: string) {
  await db.studentSkill.updateMany({
    where: {
      studentId,
      addedBy: "BASELINE",
      status: "LEARNING",
      skill: { gradeLevel: { not: grade }, source: "STANDARD" },
    },
    data: { status: "PAUSED" },
  });
}

type StudentSkillWithSkill = StudentSkill & { skill: Skill };

/** Orders a student's skills and works out which one the planner will teach next in each subject. */
function buildViews(rows: StudentSkillWithSkill[]): StudentSkillView[] {
  const statusBySkillId = new Map(rows.map((r) => [r.skillId, r.status]));
  const prerequisitesMet = (row: StudentSkillWithSkill) =>
    // Prerequisites the child doesn't have on their list don't block them
    parsePrerequisites(row.skill).every((id) => !statusBySkillId.has(id) || statusBySkillId.get(id) === "MASTERED");

  const sorted = [...rows].sort(
    (a, b) =>
      SUBJECTS.indexOf(a.skill.subject as Subject) - SUBJECTS.indexOf(b.skill.subject as Subject) ||
      Number(b.focus) - Number(a.focus) ||
      a.skill.sortOrder - b.skill.sortOrder ||
      a.createdAt.getTime() - b.createdAt.getTime()
  );

  const nextBySubject = new Map<string, string>();
  for (const row of sorted) {
    // A parent's Focus choice overrides prerequisites: they asked for this skill explicitly
    if (row.status === "LEARNING" && (row.focus || prerequisitesMet(row)) && !nextBySubject.has(row.skill.subject)) {
      nextBySubject.set(row.skill.subject, row.id);
    }
  }

  return sorted.map((row) => ({
    id: row.id,
    skillId: row.skillId,
    name: row.skill.name,
    subject: row.skill.subject,
    description: row.skill.description,
    gradeLevel: row.skill.gradeLevel,
    difficulty: row.skill.difficulty,
    masteryThreshold: row.skill.masteryThreshold,
    status: row.status as SkillStatus,
    focus: row.focus,
    addedBy: row.addedBy as "BASELINE" | "PARENT",
    isCustom: row.skill.source === "PARENT",
    ...recentStats(row.recentResults),
    questionsAttempted: row.questionsAttempted,
    prerequisitesMet: prerequisitesMet(row),
    isNext: nextBySubject.get(row.skill.subject) === row.id,
  }));
}

/** Groups skill views by subject for the Learning Engine cards. */
export function toSkillChips(views: StudentSkillView[]) {
  const bySubject: Record<string, Array<{ name: string; status: string; isNext: boolean; focus: boolean; recentPct: number | null }>> = {};
  for (const v of views) {
    (bySubject[v.subject] ||= []).push({ name: v.name, status: v.status, isNext: v.isNext, focus: v.focus, recentPct: v.recentPct });
  }
  return bySubject;
}

export async function getStudentSkills(studentId: string): Promise<StudentSkillView[]> {
  await syncBaselineSkills(prisma, studentId);
  const rows = await prisma.studentSkill.findMany({ where: { studentId }, include: { skill: true } });
  return buildViews(rows);
}

/** Skills the planner should teach next: focus skills first, then the next skill in each subject. */
export async function getSkillsForPlanner(studentId: string): Promise<{
  focus: Array<StudentSkillView & { prerequisiteNames: string[] }>;
  nextBySubject: Map<string, StudentSkillView & { prerequisiteNames: string[] }>;
}> {
  await syncBaselineSkills(prisma, studentId);
  const rows = await prisma.studentSkill.findMany({ where: { studentId }, include: { skill: true } });
  const views = buildViews(rows);
  const nameById = new Map(rows.map((r) => [r.skillId, r.skill.name]));
  const withPrereqNames = (v: StudentSkillView) => {
    const row = rows.find((r) => r.id === v.id)!;
    return { ...v, prerequisiteNames: parsePrerequisites(row.skill).map((id) => nameById.get(id)).filter((n): n is string => !!n) };
  };

  const available = views.filter((v) => v.status === "LEARNING" && (v.focus || v.prerequisitesMet));
  const nextBySubject = new Map(views.filter((v) => v.isNext).map((v) => [v.subject, withPrereqNames(v)]));
  return { focus: available.filter((v) => v.focus).map(withPrereqNames), nextBySubject };
}

/**
 * Adds an attempt's question outcomes to each targeted skill's rolling window, marking skills
 * mastered once enough recent answers meet the skill's threshold.
 */
export async function recordSkillProgress(
  tx: Prisma.TransactionClient,
  studentId: string,
  definition: WorksheetDefinition,
  questionResults: Record<string, { isCorrect: boolean }>
) {
  const rows = await tx.studentSkill.findMany({ where: { studentId }, include: { skill: true } });
  if (rows.length === 0) return;

  for (const sec of definition.sections) {
    if (sec.questions.length === 0) continue;

    // Explicit skill id (new AI worksheets), else the skill name in an AI section title "1. Grammar: <name>"
    const skillId = (sec as { curriculumSkillId?: string }).curriculumSkillId;
    const titleName = sec.title.match(/^\d+\.\s*[^:]+:\s*(.+)$/)?.[1]?.trim().toLowerCase();
    const row = rows.find((r) => (skillId ? r.skillId === skillId : titleName !== undefined && r.skill.name.toLowerCase() === titleName));
    if (!row) continue;

    const outcomes = sec.questions.map((q) => (questionResults[q.id]?.isCorrect ? "1" : "0")).join("");
    const correctCount = outcomes.split("").filter((r) => r === "1").length;
    const recentResults = (row.recentResults + outcomes).slice(-MASTERY_WINDOW);
    const { recentTotal, recentCorrect } = recentStats(recentResults);
    const nowMastered =
      row.status === "MASTERED" ||
      (recentTotal >= MIN_QUESTIONS_FOR_MASTERY && (recentCorrect / recentTotal) * 100 >= row.skill.masteryThreshold);

    const updated = await tx.studentSkill.update({
      where: { id: row.id },
      data: {
        questionsAttempted: { increment: outcomes.length },
        questionsCorrect: { increment: correctCount },
        recentResults,
        ...(nowMastered && row.status !== "MASTERED" ? { status: "MASTERED", masteredAt: new Date() } : {}),
      },
    });
    row.recentResults = updated.recentResults;
    row.status = updated.status;
  }
}

/** Replays a list of attempts' results from scratch (used by the backfill script). */
export async function resetSkillProgress(tx: Prisma.TransactionClient, studentId: string) {
  await tx.studentSkill.updateMany({
    where: { studentId },
    data: { questionsAttempted: 0, questionsCorrect: 0, recentResults: "", masteredAt: null },
  });
  await tx.studentSkill.updateMany({ where: { studentId, status: "MASTERED" }, data: { status: "LEARNING" } });
}

// ---------------------------------------------------------------------------------------------
// Skill library & parent management
// ---------------------------------------------------------------------------------------------

export interface LibrarySkill {
  id: string;
  name: string;
  subject: string;
  gradeLevel: string;
  framework: string;
  description: string;
  alreadyAdded: boolean;
}

/** Searches every framework, grade and parent-created skill (e.g. "multiplication"). */
export async function searchSkillLibrary(query: string, studentId?: string): Promise<LibrarySkill[]> {
  const q = query.trim();
  if (!q) return [];
  // SQLite LIKE is case-insensitive for ASCII
  const skills = await prisma.skill.findMany({
    where: { OR: [{ name: { contains: q } }, { description: { contains: q } }, { subject: { contains: q } }] },
    orderBy: [{ subject: "asc" }, { gradeLevel: "asc" }, { sortOrder: "asc" }],
    take: 25,
  });
  const added = studentId
    ? new Set((await prisma.studentSkill.findMany({ where: { studentId }, select: { skillId: true } })).map((s) => s.skillId))
    : new Set<string>();
  return skills.map((s) => ({
    id: s.id,
    name: s.name,
    subject: s.subject,
    gradeLevel: s.gradeLevel,
    framework: s.framework,
    description: s.description,
    alreadyAdded: added.has(s.id),
  }));
}

export async function addSkillToStudent(studentId: string, skillId: string, focus = false) {
  return prisma.studentSkill.upsert({
    where: { studentId_skillId: { studentId, skillId } },
    // Re-adding a paused skill resumes it
    update: { focus, status: "LEARNING" },
    create: { studentId, skillId, focus, addedBy: "PARENT" },
  });
}

export interface CustomSkillInput {
  name: string;
  subject: Subject;
  description: string;
  difficulty: number;
  masteryThreshold: number;
  prerequisiteSkillIds: string[];
}

/** Creates a parent-defined skill (or reuses an identical one) and assigns it to the student. */
export async function createCustomSkillForStudent(studentId: string, input: CustomSkillInput, focus: boolean) {
  const student = await prisma.student.findUniqueOrThrow({ where: { id: studentId } });
  return prisma.$transaction(async (tx) => {
    const skill = await tx.skill.upsert({
      where: { framework_gradeLevel_name: { framework: CUSTOM_FRAMEWORK_ID, gradeLevel: student.grade, name: input.name } },
      update: {},
      create: {
        framework: CUSTOM_FRAMEWORK_ID,
        gradeLevel: student.grade,
        subject: input.subject,
        name: input.name,
        description: input.description,
        // After the baseline skills in teaching order, unless the parent marks it as focus
        sortOrder: 1000,
        prerequisites: JSON.stringify(input.prerequisiteSkillIds),
        difficulty: input.difficulty,
        masteryThreshold: input.masteryThreshold,
        source: "PARENT",
      },
    });
    await tx.studentSkill.upsert({
      where: { studentId_skillId: { studentId, skillId: skill.id } },
      update: { focus, status: "LEARNING" },
      create: { studentId, skillId: skill.id, focus, addedBy: "PARENT" },
    });
    return skill;
  });
}

export async function updateStudentSkill(id: string, data: { focus?: boolean; status?: SkillStatus }) {
  const existing = await prisma.studentSkill.findUniqueOrThrow({ where: { id } });
  // "Practise again" on a mastered skill starts a fresh mastery window, otherwise the old
  // all-correct window would re-master it on the very next answer
  const restarting = data.status === "LEARNING" && existing.status === "MASTERED";
  return prisma.studentSkill.update({
    where: { id },
    data: {
      ...(data.focus !== undefined ? { focus: data.focus } : {}),
      ...(data.status ? { status: data.status } : {}),
      ...(data.status === "MASTERED" && existing.status !== "MASTERED" ? { masteredAt: new Date() } : {}),
      ...(restarting ? { recentResults: "", masteredAt: null } : {}),
    },
  });
}

/** Parent-added skills can be removed; baseline skills can only be paused (so they aren't re-added by the sync). */
export async function removeStudentSkill(id: string) {
  const row = await prisma.studentSkill.findUnique({ where: { id } });
  if (!row) return null;
  if (row.addedBy === "BASELINE") {
    return prisma.studentSkill.update({ where: { id }, data: { status: "PAUSED" } });
  }
  return prisma.studentSkill.delete({ where: { id } });
}
