import React from "react";
import { notFound } from "next/navigation";
import { getWorksheetById } from "@/repositories/worksheet.repository";
import { getStudentById } from "@/repositories/student.repository";
import { WorksheetSession } from "@/components/WorksheetSession";
import { WorksheetSection } from "@/types/worksheet.types";

import { evaluateWorksheetAttempt } from "@/lib/worksheet-loader";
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

  const [student, worksheet, latestAttempt] = await Promise.all([
    getStudentById(studentId),
    getWorksheetById(worksheetId),
    prisma.worksheetAttempt.findFirst({
      where: { studentId, worksheetId },
      include: { answers: true },
      orderBy: { completedAt: "desc" },
    }),
  ]);

  if (!student || !worksheet) {
    notFound();
  }

  // If worksheet contains pre-structured sections (e.g. from JSON definition), pass sections directly
  const wsTyped = worksheet as unknown as {
    sections?: WorksheetSection[];
    questions: Array<{ id: string; text: string; type: string; options: string | string[]; points: number }>;
  };
  const sections = wsTyped.sections;
  const questions = !sections && wsTyped.questions
    ? wsTyped.questions.map((q) => ({
        id: q.id,
        text: q.text,
        type: q.type,
        options: typeof q.options === "string" ? (q.options ? JSON.parse(q.options) : []) : (q.options || []),
        points: q.points,
      }))
    : undefined;

  let initialResult = null;
  let initialAnswers = undefined;

  if (latestAttempt && mode !== "retake") {
    const answersMap: Record<string, unknown> = {};

    if (latestAttempt.answersJson) {
      try {
        const parsedArr: Array<{ questionId: string; value: unknown }> = JSON.parse(latestAttempt.answersJson);
        if (Array.isArray(parsedArr)) {
          parsedArr.forEach((item) => {
            answersMap[item.questionId] = item.value;
          });
        }
      } catch {}
    } else if (Array.isArray(latestAttempt.answers)) {
      latestAttempt.answers.forEach((ans) => {
        let val: unknown = ans.value;
        try {
          val = JSON.parse(ans.value);
        } catch {}
        answersMap[ans.questionId] = val;
      });
    }

    initialAnswers = answersMap;

    let evalResult = null;
    if (sections && sections.length > 0) {
      evalResult = evaluateWorksheetAttempt(
        {
          id: worksheet.id,
          title: worksheet.title,
          description: worksheet.description || "",
          gradeLevel: student.grade,
          subject: worksheet.subject,
          sections,
        },
        answersMap
      );
    }

    initialResult = {
      attempt: latestAttempt,
      score: latestAttempt.score,
      totalQuestions: latestAttempt.totalQuestions,
      pointsEarned: latestAttempt.score * 10,
      previousXP: student.totalXP,
      newXP: student.totalXP,
      badgesEarnedCount: 0,
      sectionScores: evalResult?.sectionScores,
      questionResults: evalResult?.questionResults,
    };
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
        questions={questions}
        initialResult={initialResult}
        initialAnswers={initialAnswers}
      />
    </div>
  );
}
