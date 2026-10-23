/**
 * Rebuilds curriculum mastery from past attempts (e.g. attempts made before progression tracking worked).
 * Safe to re-run: each student's curriculum progress is rebuilt from scratch by replaying their attempts in order.
 */
import { prisma } from "../src/lib/prisma";
import { getWorksheetById } from "../src/repositories/worksheet.repository";
import { recordCurriculumProgress } from "../src/repositories/curriculum.repository";
import { evaluateWorksheetAttempt } from "../src/lib/worksheet-loader";

async function main() {
  const students = await prisma.student.findMany();

  for (const student of students) {
    const attempts = await prisma.worksheetAttempt.findMany({
      where: { studentId: student.id },
      orderBy: { completedAt: "asc" },
    });

    let completed: string[] = [];
    try {
      const parsed = JSON.parse(student.completedConcepts);
      // Keep any non-curriculum concepts (e.g. the profile defaults); curriculum ids are re-derived below
      if (Array.isArray(parsed)) completed = parsed.map(String).filter((c) => !/^g\d+_/.test(c));
    } catch {}

    await prisma.$transaction(async (tx) => {
      await tx.curriculumProgress.deleteMany({ where: { studentId: student.id } });

      for (const attempt of attempts) {
        const definition = await getWorksheetById(attempt.worksheetId, { includeUnpublished: true });
        if (!definition) continue;

        const answers: Record<string, unknown> = {};
        try {
          for (const a of JSON.parse(attempt.answersJson || "[]")) answers[a.questionId] = a.value;
        } catch {}

        const evalResult = evaluateWorksheetAttempt(definition, answers);
        completed = await recordCurriculumProgress(tx, student.id, definition, evalResult.questionResults, completed);
      }

      await tx.student.update({
        where: { id: student.id },
        data: { completedConcepts: JSON.stringify(completed) },
      });
    }, { timeout: 60000 });

    const mastered = await prisma.curriculumProgress.count({ where: { studentId: student.id, mastered: true } });
    console.log(`✅ ${student.name}: replayed ${attempts.length} attempt(s), ${mastered} curriculum skill(s) mastered.`);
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
