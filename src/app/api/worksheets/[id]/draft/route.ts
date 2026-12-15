import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { saveDraft, deleteDraft } from "@/repositories/draft.repository";

const MAX_ELAPSED_SECONDS = 24 * 60 * 60;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: worksheetId } = await params;
    const body = await request.json();
    const { studentId, answers, elapsedTime } = body;

    if (!studentId || typeof studentId !== "string" || !answers || typeof answers !== "object" || Array.isArray(answers)) {
      return NextResponse.json({ error: "Missing required draft payload" }, { status: 400 });
    }

    const [student, worksheet] = await Promise.all([
      prisma.student.findUnique({ where: { id: studentId }, select: { id: true } }),
      prisma.worksheet.findUnique({ where: { id: worksheetId }, select: { id: true, archived: true } }),
    ]);
    if (!student || !worksheet || worksheet.archived) {
      return NextResponse.json({ error: "Student or worksheet not found" }, { status: 404 });
    }

    const seconds = Math.min(MAX_ELAPSED_SECONDS, Math.max(0, Math.round(Number(elapsedTime) || 0)));
    const draft = await saveDraft(studentId, worksheetId, answers, seconds);

    return NextResponse.json({
      success: true,
      worksheetId,
      studentId,
      savedAt: draft.updatedAt.toISOString(),
      elapsedTime: seconds,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to save draft";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: worksheetId } = await params;
    const studentId = request.nextUrl.searchParams.get("studentId");
    if (!studentId) {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }
    await deleteDraft(studentId, worksheetId);
    return NextResponse.json({ success: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to discard draft";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
