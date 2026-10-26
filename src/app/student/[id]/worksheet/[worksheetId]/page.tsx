import React from "react";
import { notFound } from "next/navigation";
import { getWorksheetById, getAttemptReview } from "@/repositories/worksheet.repository";
import { getStudentById } from "@/repositories/student.repository";
import { getDraft } from "@/repositories/draft.repository";
import { getSettings } from "@/repositories/settings.repository";
import { WorksheetSession } from "@/components/WorksheetSession";
import { toPublicSections, worksheetSeed } from "@/lib/worksheet-public";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{
    id: string;
    worksheetId: string;
  }>;
  searchParams: Promise<{
    mode?: string;
  }>;
}

export default async function WorksheetPage({ params, searchParams }: PageProps) {
  const { id: studentId, worksheetId } = await params;
  const { mode } = await searchParams;

  const [student, worksheet, latestAttempt, settings] = await Promise.all([
    getStudentById(studentId),
    getWorksheetById(worksheetId, { studentId }),
    prisma.worksheetAttempt.findFirst({
      where: { studentId, worksheetId },
      orderBy: { completedAt: "desc" },
    }),
    getSettings(),
  ]);

  if (!student || !worksheet) {
    notFound();
  }

  // Answers are stripped before anything reaches the browser; solutions are only sent with a result
  const sections = toPublicSections(worksheet.sections, worksheetSeed(studentId, worksheetId));

  let initialResult = null;
  let initialAnswers = undefined;
  let initialDraft = null;

  if (latestAttempt && mode !== "retake") {
    const review = await getAttemptReview(latestAttempt);
    initialAnswers = review?.answers;
    initialResult = {
      attempt: latestAttempt,
      score: latestAttempt.score,
      totalQuestions: latestAttempt.totalQuestions,
      pointsEarned: latestAttempt.pointsEarned,
      previousXP: student.totalXP,
      newXP: student.totalXP,
      badgesEarnedCount: 0,
      sectionScores: review?.sectionScores,
      questionResults: review?.questionResults,
      solutions: review?.solutions,
    };
  } else {
    initialDraft = await getDraft(studentId, worksheetId);
  }

  return (
    <div className="max-w-3xl mx-auto py-4 md:py-8 px-4">
      <WorksheetSession
        studentId={student.id}
        studentName={student.name}
        worksheetId={worksheet.id}
        worksheetTitle={worksheet.title}
        worksheetSubject={worksheet.subject}
        sections={sections}
        initialResult={initialResult}
        initialAnswers={initialAnswers}
        initialDraft={initialDraft}
        soundDefault={settings.volumeEnabled}
      />
    </div>
  );
}
