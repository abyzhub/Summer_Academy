import { NextRequest, NextResponse } from "next/server";
import { createWorksheet } from "@/repositories/worksheet.repository";
import { requireParent } from "@/lib/parent-session";

const SUPPORTED_TYPES = ["MULTIPLE_CHOICE", "INPUT", "NUMBER_INPUT"];

export async function POST(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const body = await request.json();
    const { title, description, gradeLevel, subject, questions } = body;

    if (!title || !gradeLevel || !subject || !questions || !Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    for (const [idx, q] of questions.entries()) {
      const label = `Question ${idx + 1}`;
      if (!q || typeof q.text !== "string" || !q.text.trim()) {
        return NextResponse.json({ error: `${label}: text is required` }, { status: 400 });
      }
      if (!SUPPORTED_TYPES.includes(q.type)) {
        return NextResponse.json({ error: `${label}: unsupported type "${q.type}"` }, { status: 400 });
      }
      if (typeof q.correctAnswer !== "string" || !q.correctAnswer.trim()) {
        return NextResponse.json({ error: `${label}: correct answer is required` }, { status: 400 });
      }
      if (q.type === "MULTIPLE_CHOICE") {
        const options = Array.isArray(q.options) ? q.options.map((o: unknown) => String(o).trim()).filter(Boolean) : [];
        if (options.length < 2) {
          return NextResponse.json({ error: `${label}: needs at least 2 options` }, { status: 400 });
        }
        if (!options.some((o: string) => o.toLowerCase() === q.correctAnswer.trim().toLowerCase())) {
          return NextResponse.json({ error: `${label}: correct answer must match one of the options` }, { status: 400 });
        }
      }
    }

    const worksheet = await createWorksheet({
      title: String(title).trim(),
      description,
      gradeLevel,
      subject,
      questions: questions.map((q: { text: string; type: string; options?: unknown[]; correctAnswer: string; points?: unknown }) => ({
        text: q.text.trim(),
        type: q.type,
        options: Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : [],
        correctAnswer: q.correctAnswer.trim(),
        points: Number.isInteger(q.points) && (q.points as number) > 0 ? (q.points as number) : 10,
      })),
    });
    return NextResponse.json(worksheet);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to create worksheet";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
