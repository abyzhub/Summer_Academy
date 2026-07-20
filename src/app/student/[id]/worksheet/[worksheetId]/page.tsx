import React from "react";
import { notFound } from "next/navigation";
import { getWorksheetById } from "@/repositories/worksheet.repository";
import { getStudentById } from "@/repositories/student.repository";
import { WorksheetSession } from "@/components/WorksheetSession";
import { WorksheetSection } from "@/types/worksheet.types";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{
    id: string;
    worksheetId: string;
  }>;
}

export default async function WorksheetPage({ params }: PageProps) {
  const { id: studentId, worksheetId } = await params;

  const [student, worksheet] = await Promise.all([
    getStudentById(studentId),
    getWorksheetById(worksheetId),
  ]);

  if (!student || !worksheet) {
    notFound();
  }

  // If worksheet contains pre-structured sections (e.g. from JSON definition), pass sections directly
  const wsTyped = worksheet as unknown as { sections?: WorksheetSection[]; questions: Array<{ id: string; text: string; type: string; options: string; points: number }> };
  const sections = wsTyped.sections;
  const questions = !sections
    ? wsTyped.questions.map((q) => ({
        id: q.id,
        text: q.text,
        type: q.type,
        options: q.options ? JSON.parse(q.options) : [],
        points: q.points,
      }))
    : undefined;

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
      />
    </div>
  );
}
