import { NextRequest, NextResponse } from "next/server";
import {
  submitWorksheetAttempt,
  StudentNotFoundError,
  WorksheetNotFoundError,
} from "@/repositories/worksheet.repository";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: worksheetId } = await params;
    const body = await request.json();
    const { studentId, answers, elapsedTime, submissionId, source } = body;

    if (!studentId || typeof studentId !== "string" || !Array.isArray(answers)) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    const validAnswers = answers.every(
      (a: unknown) => typeof a === "object" && a !== null && typeof (a as { questionId?: unknown }).questionId === "string"
    );
    if (!validAnswers) {
      return NextResponse.json({ error: "Each answer needs a questionId" }, { status: 400 });
    }
    if (submissionId !== undefined && (typeof submissionId !== "string" || submissionId.length > 100)) {
      return NextResponse.json({ error: "Invalid submissionId" }, { status: 400 });
    }

    const result = await submitWorksheetAttempt({
      studentId,
      worksheetId,
      answers,
      elapsedTime: typeof elapsedTime === "number" ? elapsedTime : 0,
      submissionId,
      source: source === "PAPER" ? "PAPER" : "SCREEN",
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof WorksheetNotFoundError || error instanceof StudentNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const msg = error instanceof Error ? error.message : "Failed to submit attempt";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
