import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: worksheetId } = await params;
    const body = await request.json();
    const { studentId, answers, elapsedTime } = body;

    if (!studentId || !answers) {
      return NextResponse.json({ error: "Missing required draft payload" }, { status: 400 });
    }

    // Return success response acknowledging autosave draft
    return NextResponse.json({
      success: true,
      worksheetId,
      studentId,
      savedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      elapsedTime,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to save draft";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
