import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const aiWorksheets = await prisma.aIWorksheet.findMany({
      include: { student: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(aiWorksheets);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch AI worksheets";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { aiWorksheetId, action } = body; // action: "APPROVED" | "REJECTED"

    if (!aiWorksheetId || !action) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }

    const aiWorksheet = await prisma.aIWorksheet.findUnique({
      where: { id: aiWorksheetId },
    });

    if (!aiWorksheet) {
      return NextResponse.json({ error: "AI Worksheet not found" }, { status: 404 });
    }

    if (action === "REJECTED") {
      const updated = await prisma.aIWorksheet.update({
        where: { id: aiWorksheetId },
        data: { status: "REJECTED" },
      });
      return NextResponse.json({ success: true, status: "REJECTED", aiWorksheet: updated });
    }

    if (action === "APPROVED") {
      // 1. Mark AIWorksheet as APPROVED
      const updatedAI = await prisma.aIWorksheet.update({
        where: { id: aiWorksheetId },
        data: { status: "APPROVED" },
      });

      // 2. Publish as a standard Worksheet in DB so student can access it
      const payload = JSON.parse(aiWorksheet.jsonDefinition);
      const answerKeyMap = JSON.parse(aiWorksheet.answerKey || "{}");
      const allQuestions = (payload.sections || []).flatMap((sec: { questions?: unknown[] }) => sec.questions || []);

      const publishedWs = await prisma.worksheet.create({
        data: {
          id: aiWorksheet.id, // match ID so student route loads it seamlessly
          title: aiWorksheet.title,
          description: aiWorksheet.description,
          gradeLevel: aiWorksheet.gradeLevel,
          subject: aiWorksheet.subject,
          questions: {
            create: (allQuestions as Array<{ id: string; text: string; type: string; options?: string[]; pairs?: unknown[]; items?: string[]; correctAnswer?: string; points?: number }>).map((q) => ({
              id: q.id,
              text: q.text,
              type: q.type,
              options: JSON.stringify(q.options || q.pairs || q.items || []),
              correctAnswer: String(answerKeyMap[q.id] || q.correctAnswer || ""),
              points: q.points || 10,
            })),
          },
        },
      });

      return NextResponse.json({
        success: true,
        status: "APPROVED",
        aiWorksheet: updatedAI,
        publishedWorksheet: publishedWs,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to process approval";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
