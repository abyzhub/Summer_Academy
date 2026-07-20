import { NextRequest, NextResponse } from "next/server";
import { createWorksheet } from "@/repositories/worksheet.repository";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, description, gradeLevel, subject, questions } = body;

    if (!title || !gradeLevel || !subject || !questions || !Array.isArray(questions)) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const worksheet = await createWorksheet({
      title,
      description,
      gradeLevel,
      subject,
      questions,
    });
    return NextResponse.json(worksheet);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to create worksheet";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
