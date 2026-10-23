import { prisma } from "@/lib/prisma";

export async function saveDraft(studentId: string, worksheetId: string, answers: Record<string, unknown>, elapsedTime: number) {
  return prisma.worksheetDraft.upsert({
    where: { studentId_worksheetId: { studentId, worksheetId } },
    update: { answersJson: JSON.stringify(answers), elapsedTime },
    create: { studentId, worksheetId, answersJson: JSON.stringify(answers), elapsedTime },
  });
}

export async function getDraft(studentId: string, worksheetId: string) {
  const draft = await prisma.worksheetDraft.findUnique({
    where: { studentId_worksheetId: { studentId, worksheetId } },
  });
  if (!draft) return null;

  let answers: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(draft.answersJson);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) answers = parsed;
  } catch {
    // Corrupt draft: treat as empty
  }
  return { answers, elapsedTime: draft.elapsedTime, updatedAt: draft.updatedAt.toISOString() };
}

export async function deleteDraft(studentId: string, worksheetId: string) {
  await prisma.worksheetDraft.deleteMany({ where: { studentId, worksheetId } });
}

/** Most recently updated unfinished worksheet for the dashboard "resume" banner. */
export async function getLatestDraftForStudent(studentId: string) {
  return prisma.worksheetDraft.findFirst({
    where: { studentId, worksheet: { archived: false } },
    include: { worksheet: { include: { questions: { select: { id: true } } } } },
    orderBy: { updatedAt: "desc" },
  });
}
