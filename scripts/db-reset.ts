import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🧹 Starting database cleanup (clearing all past assignments, attempts, scores, and analytics)...");

  // 1. Delete all attempts, answers, XP events, analytics, lesson plans, AI worksheets, and AI logs
  await prisma.answer.deleteMany();
  await prisma.worksheetAttempt.deleteMany();
  await prisma.xPEvent.deleteMany();
  await prisma.domainAnalytics.deleteMany();
  await prisma.aIWorksheet.deleteMany();
  await prisma.aILog.deleteMany();
  await prisma.lessonPlan.deleteMany();
  await prisma.worksheetDraft.deleteMany();
  // Skill progress is cleared, but the skills parents chose for each child are kept
  await prisma.studentSkill.updateMany({ data: { questionsAttempted: 0, questionsCorrect: 0, recentResults: "", masteredAt: null } });
  await prisma.studentSkill.updateMany({ where: { status: "MASTERED" }, data: { status: "LEARNING" } });

  // Delete custom/old assigned worksheets (questions cascade) except default core seeds, and restore archived seeds
  await prisma.worksheet.updateMany({
    where: { id: { in: ["ws_summer_mastery_5th", "ws_junior_explorer_2nd"] } },
    data: { archived: false },
  });
  await prisma.worksheet.deleteMany({
    where: {
      id: {
        notIn: ["ws_summer_mastery_5th", "ws_junior_explorer_2nd"],
      },
    },
  });

  console.log("✅ Cleared all past attempts, custom assigned worksheets, analytics, lesson plans, and AI worksheets.");

  // 2. Reset student XP, streaks, and disconnect all badges
  const students = await prisma.student.findMany();
  for (const s of students) {
    await prisma.student.update({
      where: { id: s.id },
      data: {
        totalXP: 0,
        currentStreak: 0,
        highestStreak: 0,
        completedConcepts: "[]",
        badges: {
          set: [], // Disconnect all earned badges
        },
      },
    });
  }

  console.log(`✅ Reset XP, streaks, and badges for ${students.length} student profile(s).`);
  console.log("✨ Database cleanup complete! The kids now have a fresh start.");
}

main()
  .catch((e) => {
    console.error("❌ Reset error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
