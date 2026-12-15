import { NextRequest, NextResponse } from "next/server";
import { generateDeterministicLessonPlan } from "@/lib/services/lesson-planner.service";
import { generateAIWorksheetFromDeterministicPlan } from "@/lib/services/worksheet-generator.service";
import { requireParent } from "@/lib/parent-session";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const body = await request.json();
    const { studentId } = body;

    if (!studentId || typeof studentId !== "string") {
      return NextResponse.json({ error: "Missing required studentId parameter" }, { status: 400 });
    }

    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // 1. Generate Deterministic Lesson Plan in pure TypeScript (NO LLM calls)
    const plan = await generateDeterministicLessonPlan(studentId);

    // 2. Generate AI Worksheet using bounded per-section content generator & assembler
    const { aiWorksheetId, worksheet } = await generateAIWorksheetFromDeterministicPlan(studentId, plan);

    return NextResponse.json({
      success: true,
      aiWorksheetId,
      status: "PENDING_APPROVAL",
      message: "AI Worksheet generated successfully. Awaiting Parent Approval.",
      worksheetTitle: worksheet.title,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to generate AI worksheet";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
