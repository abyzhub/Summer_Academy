import { NextRequest, NextResponse } from "next/server";
import { submitWorksheetAttempt } from "@/repositories/worksheet.repository";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: worksheetId } = await params;
    const body = await request.json();
    const { studentId, answers } = body;

    if (!studentId || !answers || !Array.isArray(answers)) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const result = await submitWorksheetAttempt(studentId, worksheetId, answers);
    return NextResponse.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to submit attempt";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
