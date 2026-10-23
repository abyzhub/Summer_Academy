import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireParent } from "@/lib/parent-session";

export async function GET() {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const aiWorksheets = await prisma.aIWorksheet.findMany({
      include: { student: { select: { id: true, name: true, grade: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(aiWorksheets);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch AI worksheets";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

type PayloadQuestion = {
  id: string;
  text?: string;
  type?: string;
  options?: string[];
  pairs?: unknown[];
  items?: string[];
  correctAnswer?: unknown;
  points?: number;
};

export async function POST(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const body = await request.json();
    const { aiWorksheetId, action } = body; // action: "APPROVED" | "REJECTED"

    if (!aiWorksheetId || !action) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    if (action !== "APPROVED" && action !== "REJECTED") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const aiWorksheet = await prisma.aIWorksheet.findUnique({
      where: { id: aiWorksheetId },
    });

    if (!aiWorksheet) {
      return NextResponse.json({ error: "AI Worksheet not found" }, { status: 404 });
    }

    if (action === "REJECTED") {
      const updated = await prisma.$transaction(async (tx) => {
        // If it was approved earlier, take the published copy away from the student (history is kept)
        await tx.worksheet.updateMany({
          where: { id: aiWorksheet.id },
          data: { archived: true },
        });
        return tx.aIWorksheet.update({
          where: { id: aiWorksheetId },
          data: { status: "REJECTED" },
        });
      });
      return NextResponse.json({ success: true, status: "REJECTED", aiWorksheet: updated });
    }

    // APPROVED: parse everything first so a corrupt definition never leaves a half-published worksheet
    let payload: { sections?: Array<{ questions?: PayloadQuestion[] }> };
    let answerKeyMap: Record<string, unknown>;
    try {
      payload = JSON.parse(aiWorksheet.jsonDefinition || "{}");
      answerKeyMap = JSON.parse(aiWorksheet.answerKey || "{}");
    } catch {
      return NextResponse.json({ error: "This AI worksheet's content is corrupt and cannot be published. Please reject it and generate a new one." }, { status: 422 });
    }

    const allQuestions = (payload.sections || []).flatMap((sec) => sec.questions || []);
    if (allQuestions.length === 0) {
      return NextResponse.json({ error: "This AI worksheet has no questions and cannot be published." }, { status: 422 });
    }

    const formattedQuestions = allQuestions.map((q, idx) => {
      const rawAns = answerKeyMap[q.id] ?? q.correctAnswer ?? "";
      const ansVal = typeof rawAns === "object" && rawAns !== null ? JSON.stringify(rawAns) : String(rawAns);

      return {
        id: `${aiWorksheet.id}_q_${idx + 1}`, // Scoped unique ID preventing collisions
        text: q.text || "Question",
        type: q.type || "MULTIPLE_CHOICE",
        options: JSON.stringify(q.options || q.pairs || q.items || []),
        correctAnswer: ansVal,
        points: q.points || 10,
      };
    });

    try {
      const result = await prisma.$transaction(async (tx) => {
        const updatedAI = await tx.aIWorksheet.update({
          where: { id: aiWorksheetId },
          data: { status: "APPROVED" },
        });

        // Re-approving a previously rejected worksheet simply un-archives the published copy
        const existingWs = await tx.worksheet.findUnique({ where: { id: aiWorksheet.id } });
        const publishedWs = existingWs
          ? await tx.worksheet.update({
              where: { id: aiWorksheet.id },
              data: { archived: false },
              include: { questions: true },
            })
          : await tx.worksheet.create({
              data: {
                id: aiWorksheet.id,
                title: aiWorksheet.title,
                description: aiWorksheet.description,
                gradeLevel: aiWorksheet.gradeLevel,
                subject: aiWorksheet.subject,
                // Generated from this child's weaknesses, so only they should see it
                assignedStudentId: aiWorksheet.studentId,
                questions: { create: formattedQuestions },
              },
              include: { questions: true },
            });

        return { updatedAI, publishedWs };
      });

      return NextResponse.json({
        success: true,
        status: "APPROVED",
        aiWorksheet: result.updatedAI,
        publishedWorksheet: result.publishedWs,
      });
    } catch (err) {
      // A concurrent approval already created the worksheet: treat as success
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const publishedWs = await prisma.worksheet.findUnique({ where: { id: aiWorksheet.id }, include: { questions: true } });
        const updatedAI = await prisma.aIWorksheet.findUnique({ where: { id: aiWorksheetId } });
        return NextResponse.json({ success: true, status: "APPROVED", aiWorksheet: updatedAI, publishedWorksheet: publishedWs });
      }
      throw err;
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to process approval";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
