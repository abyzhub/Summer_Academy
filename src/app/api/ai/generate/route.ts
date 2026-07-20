import { NextRequest, NextResponse } from "next/server";
import { generateAILessonPlan } from "@/lib/services/lesson-planner.service";
import { generateAIWorksheetFromLessonPlan } from "@/lib/services/worksheet-generator.service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { studentId } = body;

    if (!studentId) {
      return NextResponse.json({ error: "Missing required studentId parameter" }, { status: 400 });
    }

    // 1. Generate AI Lesson Plan from Learning Engine analytics
    const { plan } = await generateAILessonPlan(studentId);

    // 2. Generate AI Worksheet (returns HTML, Answer key, Rubric, Explanation)
    const { aiWorksheetId, worksheet } = await generateAIWorksheetFromLessonPlan(studentId, plan);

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
