import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ALL_LEARNING_DOMAINS, evaluateDomainRecommendation } from "@/lib/learning-engine";

export async function getStudentDomainAnalytics(studentId: string) {
  const existingRecords = await prisma.domainAnalytics.findMany({
    where: { studentId },
  });

  const recordMap = new Map(existingRecords.map((r) => [r.domain, r]));

  // Ensure all 11 domains are represented
  return ALL_LEARNING_DOMAINS.map((domain) => {
    if (recordMap.has(domain)) {
      return recordMap.get(domain)!;
    }
    return {
      id: `temp_${domain}`,
      studentId,
      domain,
      accuracy: 0.0,
      averageAccuracy: 0.0,
      recentAccuracy: 0.0,
      totalTimeSeconds: 0,
      avgTimeSeconds: 0,
      attemptsCount: 0,
      totalXP: 0,
      currentStreak: 0,
      highestStreak: 0,
      difficulty: "Intermediate",
      recommendation: "Keep same" as const,
      recReason: "No attempts recorded yet for this domain.",
      updatedAt: new Date(),
    };
  });
}

// Weight of the latest attempt in recentAccuracy (0.5 = the last ~3 attempts dominate)
const RECENT_WEIGHT = 0.5;

export type DomainAttemptStats = Record<
  string,
  { totalQuestions: number; correctCount: number; pointsEarned: number; timeSeconds: number }
>;

/**
 * Applies one attempt's per-domain results. Must be called inside the caller's transaction
 * so analytics and streaks only change if the attempt itself is recorded.
 */
export async function updateDomainAnalyticsForAttempt(
  tx: Prisma.TransactionClient,
  studentId: string,
  domainStats: DomainAttemptStats
) {
  {
    let overallStreakIncrement = Object.keys(domainStats).length > 0;

    for (const [domainName, stats] of Object.entries(domainStats)) {
      const attemptAccuracy = stats.totalQuestions > 0 ? (stats.correctCount / stats.totalQuestions) * 100 : 0;
      if (attemptAccuracy < 75) overallStreakIncrement = false;

      const existing = await tx.domainAnalytics.findUnique({
        where: {
          studentId_domain: {
            studentId,
            domain: domainName,
          },
        },
      });

      const attemptsCount = (existing?.attemptsCount || 0) + 1;
      const totalTimeSeconds = (existing?.totalTimeSeconds || 0) + stats.timeSeconds;
      const avgTimeSeconds = Math.round(totalTimeSeconds / attemptsCount);

      const prevAvg = existing?.averageAccuracy || 0;
      const newAverageAccuracy = Math.round(((prevAvg * (attemptsCount - 1) + attemptAccuracy) / attemptsCount) * 10) / 10;

      const currentStreak = attemptAccuracy >= 75 ? (existing?.currentStreak || 0) + 1 : 0;
      const highestStreak = Math.max(currentStreak, existing?.highestStreak || 0);
      const totalXP = (existing?.totalXP || 0) + stats.pointsEarned;

      // Level changes follow recent performance (exponential moving average), so a child who has
      // improved isn't held back by early weak attempts in the lifetime average
      const previousRecent = existing && existing.attemptsCount > 0 ? existing.recentAccuracy || existing.averageAccuracy : null;
      const recentAccuracy = Math.round(
        (previousRecent === null ? attemptAccuracy : previousRecent * (1 - RECENT_WEIGHT) + attemptAccuracy * RECENT_WEIGHT) * 10
      ) / 10;

      // Evaluate deterministic recommendation
      const rec = evaluateDomainRecommendation(recentAccuracy, attemptsCount, existing?.difficulty || "Intermediate");

      await tx.domainAnalytics.upsert({
        where: {
          studentId_domain: {
            studentId,
            domain: domainName,
          },
        },
        update: {
          accuracy: Math.round(attemptAccuracy * 10) / 10,
          averageAccuracy: newAverageAccuracy,
          recentAccuracy,
          totalTimeSeconds,
          avgTimeSeconds,
          attemptsCount,
          totalXP,
          currentStreak,
          highestStreak,
          difficulty: rec.nextDifficulty,
          recommendation: rec.recommendation,
          recReason: rec.reason,
        },
        create: {
          studentId,
          domain: domainName,
          accuracy: Math.round(attemptAccuracy * 10) / 10,
          averageAccuracy: newAverageAccuracy,
          recentAccuracy,
          totalTimeSeconds,
          avgTimeSeconds,
          attemptsCount,
          totalXP,
          currentStreak,
          highestStreak,
          difficulty: rec.nextDifficulty,
          recommendation: rec.recommendation,
          recReason: rec.reason,
        },
      });
    }

    // Update overall student streak
    const student = await tx.student.findUnique({ where: { id: studentId } });
    if (student) {
      const newStreak = overallStreakIncrement ? student.currentStreak + 1 : 0;
      const newHighest = Math.max(newStreak, student.highestStreak);
      await tx.student.update({
        where: { id: studentId },
        data: {
          currentStreak: newStreak,
          highestStreak: newHighest,
        },
      });
    }
  }
}

export async function updateDomainDifficultyManual(
  studentId: string,
  domain: string,
  difficulty: string
) {
  let recommendation = "Keep same";
  if (difficulty === "Advanced" || difficulty === "Challenge") {
    recommendation = "Increase difficulty";
  } else if (difficulty === "Beginner") {
    recommendation = "Focus & Support";
  }

  return prisma.domainAnalytics.upsert({
    where: {
      studentId_domain: {
        studentId,
        domain,
      },
    },
    update: {
      difficulty,
      recommendation,
      recReason: `Manual Parent Override set to ${difficulty}.`,
    },
    create: {
      studentId,
      domain,
      difficulty,
      recommendation,
      recReason: `Manual Parent Override set to ${difficulty}.`,
    },
  });
}
