/**
 * Rebuilds skill mastery from past attempts (e.g. attempts made before progression tracking worked).
 * Safe to re-run: each student's skill progress is reset and rebuilt by replaying their attempts in order.
 */
import { prisma } from "../src/lib/prisma";
import { getWorksheetById } from "../src/repositories/worksheet.repository";
import { recordSkillProgress, resetSkillProgress, syncBaselineSkills } from "../src/repositories/student-skill.repository";
import { evaluateWorksheetAttempt } from "../src/lib/worksheet-loader";

async function main() {
  const students = await prisma.student.findMany();

  for (const student of students) {
    await syncBaselineSkills(prisma, student.id);
    const attempts = await prisma.worksheetAttempt.findMany({
      where: { studentId: student.id },
      orderBy: { completedAt: "asc" },
    });

    await prisma.$transaction(async (tx) => {
      await resetSkillProgress(tx, student.id);

      for (const attempt of attempts) {
        const definition = await getWorksheetById(attempt.worksheetId, { includeUnpublished: true });
        if (!definition) continue;

        const answers: Record<string, unknown> = {};
        try {
          for (const a of JSON.parse(attempt.answersJson || "[]")) answers[a.questionId] = a.value;
        } catch {}

        const evalResult = evaluateWorksheetAttempt(definition, answers);
        await recordSkillProgress(tx, student.id, definition, evalResult.questionResults);
      }
    }, { timeout: 60000 });

    const mastered = await prisma.studentSkill.count({ where: { studentId: student.id, status: "MASTERED" } });
    console.log(`✅ ${student.name}: replayed ${attempts.length} attempt(s), ${mastered} skill(s) mastered.`);
  }
}

main()
  .catch((e) => {
    console.error("❌ Backfill error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
