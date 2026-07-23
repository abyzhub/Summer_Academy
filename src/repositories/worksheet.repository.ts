import { prisma } from "@/lib/prisma";
import { getWorksheetDefinitionById, evaluateWorksheetAttempt } from "@/lib/worksheet-loader";
import { classifyQuestionDomains } from "@/lib/learning-engine";
import { updateDomainAnalyticsForAttempt } from "@/repositories/analytics.repository";
import { normalizeSection } from "@/lib/worksheet-normalizer";

export async function getWorksheets() {
  return prisma.worksheet.findMany({
    include: {
      questions: true,
      attempts: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getWorksheetsByGrade(gradeLevel: string) {
  return prisma.worksheet.findMany({
    where: { gradeLevel },
    include: {
      questions: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getWorksheetById(id: string) {
  // 1. First check if a static JSON definition exists
  const jsonWs = getWorksheetDefinitionById(id);
  if (jsonWs) {
    const normalizedSections = jsonWs.sections.map((s) => normalizeSection(s));
    return {
      id: jsonWs.id,
      title: jsonWs.title,
      description: jsonWs.description,
      gradeLevel: jsonWs.gradeLevel,
      subject: jsonWs.subject,
      sections: normalizedSections,
      questions: normalizedSections.flatMap((s) => s.questions),
    };
  }

  // 2. Check if an AIWorksheet exists in DB
  const aiWs = await prisma.aIWorksheet.findUnique({
    where: { id },
  });

  if (aiWs && aiWs.jsonDefinition) {
    try {
      const payload = JSON.parse(aiWs.jsonDefinition);
      let answerKeyMap: Record<string, string> = {};
      if (aiWs.answerKey) {
        try { answerKeyMap = JSON.parse(aiWs.answerKey); } catch {}
      } else if (payload.answerKey) {
        answerKeyMap = payload.answerKey;
      }

      if (payload.sections && Array.isArray(payload.sections)) {
        const normalizedSections = payload.sections.map((s: Record<string, unknown>) => normalizeSection(s, answerKeyMap));
        return {
          id: aiWs.id,
          title: aiWs.title || payload.title,
          description: aiWs.description || payload.description,
          gradeLevel: aiWs.gradeLevel || payload.gradeLevel,
          subject: aiWs.subject || payload.subject,
          sections: normalizedSections,
          questions: normalizedSections.flatMap((s: { questions?: unknown[] }) => s.questions || []),
        };
      }
    } catch (e) {
      console.error("Failed to parse AIWorksheet jsonDefinition in getWorksheetById", e);
    }
  }

  // 3. Fallback to standard Worksheet table
  return prisma.worksheet.findUnique({
    where: { id },
    include: {
      questions: true,
    },
  });
}

export async function submitWorksheetAttempt(
  studentId: string,
  worksheetId: string,
  submittedAnswers: { questionId: string; value: unknown }[],
  elapsedTime: number = 0
) {
  const answersMap: Record<string, unknown> = {};
  submittedAnswers.forEach((sa) => {
    answersMap[sa.questionId] = sa.value;
  });

  let jsonWs = getWorksheetDefinitionById(worksheetId);
  if (jsonWs) {
    jsonWs = {
      ...jsonWs,
      sections: jsonWs.sections.map((s) => normalizeSection(s)),
    };
  }

  if (!jsonWs) {
    const aiWs = await prisma.aIWorksheet.findUnique({
      where: { id: worksheetId },
    });
    if (aiWs && aiWs.jsonDefinition) {
      try {
        const payload = JSON.parse(aiWs.jsonDefinition);
        let answerKeyMap: Record<string, string> = {};
        if (aiWs.answerKey) {
          try { answerKeyMap = JSON.parse(aiWs.answerKey); } catch {}
        } else if (payload.answerKey) {
          answerKeyMap = payload.answerKey;
        }

        if (payload.sections && Array.isArray(payload.sections)) {
          const normalizedSections = payload.sections.map((s: Record<string, unknown>) => normalizeSection(s, answerKeyMap));
          jsonWs = {
            id: aiWs.id,
            title: aiWs.title || payload.title,
            description: aiWs.description || payload.description,
            gradeLevel: aiWs.gradeLevel || payload.gradeLevel,
            subject: aiWs.subject || payload.subject,
            sections: normalizedSections,
          } as import("@/types/worksheet.types").WorksheetDefinition;
        }
      } catch (e) {
        console.error("Failed to parse AIWorksheet jsonDefinition in submitWorksheetAttempt", e);
      }
    }
  }

  if (jsonWs) {
    // Grade JSON multi-section worksheet definition
    const evalResult = evaluateWorksheetAttempt(jsonWs, answersMap);

    // Build domain stats for Learning Engine
    const domainStats: Record<string, { totalQuestions: number; correctCount: number; pointsEarned: number; timeSeconds: number }> = {};
    const questionCount = evalResult.totalQuestions || 1;
    const estTimePerQuestion = Math.max(5, Math.round(elapsedTime / questionCount));

    jsonWs.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        const qRes = evalResult.questionResults[q.id];
        const isCorrect = qRes?.isCorrect || false;
        const points = qRes?.pointsEarned || 0;

        const questionDomains = classifyQuestionDomains(sec.title, sec.subject, q.text, q.type);

        questionDomains.forEach((dom) => {
          if (!domainStats[dom]) {
            domainStats[dom] = { totalQuestions: 0, correctCount: 0, pointsEarned: 0, timeSeconds: 0 };
          }
          domainStats[dom].totalQuestions += 1;
          if (isCorrect) domainStats[dom].correctCount += 1;
          domainStats[dom].pointsEarned += points;
          domainStats[dom].timeSeconds += estTimePerQuestion;
        });
      });
    });

    // Process Learning Engine domain updates
    await updateDomainAnalyticsForAttempt(studentId, domainStats);

    return prisma.$transaction(async (tx) => {
      const attempt = await tx.worksheetAttempt.create({
        data: {
          studentId,
          worksheetId,
          score: evalResult.totalScore,
          totalQuestions: evalResult.totalQuestions,
          elapsedTime,
          answersJson: JSON.stringify(submittedAnswers),
        },
      });

      const student = await tx.student.findUnique({
        where: { id: studentId },
        include: { badges: true },
      });

      if (!student) throw new Error("Student not found");

      const newXP = student.totalXP + evalResult.totalPointsEarned;

      await tx.xPEvent.create({
        data: {
          studentId,
          amount: evalResult.totalPointsEarned,
          description: `Completed worksheet: ${jsonWs.title}`,
        },
      });

      // Update skill progress
      const skills = await tx.skill.findMany({
        where: { gradeLevel: student.grade },
      });

      for (const skill of skills) {
        const accuracy = evalResult.totalQuestions > 0 ? (evalResult.totalScore / evalResult.totalQuestions) * 100 : 0;
        const progressDelta = (accuracy / 100) * 10;

        const existingProgress = await tx.skillProgress.findUnique({
          where: {
            studentId_skillId: {
              studentId,
              skillId: skill.id,
            },
          },
        });

        if (existingProgress) {
          await tx.skillProgress.update({
            where: { id: existingProgress.id },
            data: { proficiency: Math.min(100.0, existingProgress.proficiency + progressDelta) },
          });
        } else {
          await tx.skillProgress.create({
            data: {
              studentId,
              skillId: skill.id,
              proficiency: progressDelta,
            },
          });
        }
      }

      // Check badges
      const newBadgesToConnect: string[] = [];
      const currentBadgeNames = student.badges.map((b) => b.name);

      if (evalResult.totalScore === evalResult.totalQuestions && !currentBadgeNames.includes("Perfect Score")) {
        const badge = await tx.badge.findUnique({ where: { name: "Perfect Score" } });
        if (badge) newBadgesToConnect.push(badge.id);
      }

      const thresholdBadges = await tx.badge.findMany({
        where: {
          xpThreshold: { gt: 0, lte: newXP },
          id: { notIn: student.badges.map((b) => b.id).concat(newBadgesToConnect) },
        },
      });
      thresholdBadges.forEach((tb) => newBadgesToConnect.push(tb.id));

      await tx.student.update({
        where: { id: studentId },
        data: {
          totalXP: newXP,
          badges: { connect: newBadgesToConnect.map((id) => ({ id })) },
        },
      });

      return {
        attempt,
        score: evalResult.totalScore,
        totalQuestions: evalResult.totalQuestions,
        pointsEarned: evalResult.totalPointsEarned,
        previousXP: student.totalXP,
        newXP,
        badgesEarnedCount: newBadgesToConnect.length,
        sectionScores: evalResult.sectionScores,
        questionResults: evalResult.questionResults,
      };
    });
  }

  // Fallback DB grading
  return prisma.$transaction(async (tx) => {
    const worksheet = await tx.worksheet.findUnique({
      where: { id: worksheetId },
      include: { questions: true },
    });

    if (!worksheet) throw new Error("Worksheet not found");

    let score = 0;
    let totalPoints = 0;
    worksheet.questions.forEach((q) => {
      const submitted = submittedAnswers.find((sa) => sa.questionId === q.id);
      const val = (submitted?.value || "").toString().trim();
      const isCorrect = val.toLowerCase() === q.correctAnswer.toLowerCase();

      if (isCorrect) {
        score += 1;
        totalPoints += q.points;
      }
    });

    const attempt = await tx.worksheetAttempt.create({
      data: {
        studentId,
        worksheetId,
        score,
        totalQuestions: worksheet.questions.length,
        elapsedTime,
      },
    });

    const student = await tx.student.findUnique({
      where: { id: studentId },
      include: { badges: true },
    });

    if (!student) throw new Error("Student not found");

    const newXP = student.totalXP + totalPoints;

    await tx.xPEvent.create({
      data: {
        studentId,
        amount: totalPoints,
        description: `Completed worksheet: ${worksheet.title}`,
      },
    });

    return {
      attempt,
      score,
      totalQuestions: worksheet.questions.length,
      pointsEarned: totalPoints,
      previousXP: student.totalXP,
      newXP,
      badgesEarnedCount: 0,
    };
  });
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
          options: JSON.stringify(q.options),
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

export async function deleteWorksheet(id: string) {
  return prisma.worksheet.delete({
    where: { id },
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
