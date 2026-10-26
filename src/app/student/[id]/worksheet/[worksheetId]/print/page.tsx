import React from "react";
import { notFound } from "next/navigation";
import { getWorksheetById } from "@/repositories/worksheet.repository";
import { getStudentById } from "@/repositories/student.repository";
import { toPublicSections, worksheetSeed } from "@/lib/worksheet-public";
import { numberQuestions } from "@/lib/paper-answers";
import { isInstructionText } from "@/lib/worksheet-normalizer";
import { PaperQuestion } from "@/components/worksheet/PaperQuestion";
import { PrintButton } from "@/components/worksheet/PrintButton";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string; worksheetId: string }>;
}

/** Printable worksheet for paper mode: same question numbers and letters the photo reader expects. */
export default async function PrintWorksheetPage({ params }: PageProps) {
  const { id: studentId, worksheetId } = await params;
  const [student, worksheet] = await Promise.all([
    getStudentById(studentId),
    getWorksheetById(worksheetId, { studentId }),
  ]);
  if (!student || !worksheet) notFound();

  const sections = toPublicSections(worksheet.sections, worksheetSeed(studentId, worksheetId));
  const numbered = numberQuestions(sections);

  return (
    <div className="max-w-3xl mx-auto bg-white text-black p-6 sm:p-10 print:p-0 rounded-xl print:rounded-none shadow print:shadow-none">
      <div className="flex items-center justify-between gap-3 mb-4 print:hidden">
        <a href={`/student/${studentId}/worksheet/${worksheetId}`} className="text-sm font-bold text-blue-700 underline">
          ← Back to the quest
        </a>
        <PrintButton />
      </div>

      <header className="border-b-2 border-black pb-3 mb-4 space-y-1">
        <h1 className="text-2xl font-extrabold">{worksheet.title}</h1>
        <div className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
          <span>
            Name: <strong>{student.name}</strong>
          </span>
          <span>Date: ____________</span>
          <span className="text-xs text-gray-600">Code: {worksheetId.slice(-6).toUpperCase()}</span>
        </div>
        <p className="text-xs text-gray-700">
          Write clearly in pen. For lettered answers write a capital letter (A, B, C…). When you finish, take a photo of every page.
        </p>
      </header>

      {sections.map((sec) => {
        const passage = sec.passage && !isInstructionText(sec.passage) ? sec.passage : null;
        const instructions = (sec as { instructions?: string }).instructions;
        const questions = numbered.filter((n) => sec.questions.some((q) => q.id === n.question.id));
        if (questions.length === 0) return null;
        return (
          <section key={sec.id} className="mb-6 break-inside-avoid-page">
            <h2 className="text-lg font-extrabold border-b border-black/40 mb-2">{sec.title}</h2>
            {instructions && <p className="text-xs italic mb-2">{instructions}</p>}
            {passage && <p className="text-sm leading-relaxed border-l-4 border-black/30 pl-3 my-3">{passage}</p>}
            {questions.map(({ number, question }) => (
              <PaperQuestion key={question.id} number={number} question={question} variant="print" />
            ))}
          </section>
        );
      })}
    </div>
  );
}
