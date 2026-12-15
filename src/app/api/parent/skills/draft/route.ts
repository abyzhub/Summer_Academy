import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/lib/parent-session";
import { prisma } from "@/lib/prisma";
import { isSubject } from "@/lib/curriculum/frameworks";
import { normalizeSkillRequest } from "@/lib/services/skill-normalizer.service";

/** POST /api/parent/skills/draft { studentId, text, subject? } — AI turns free text into a skill draft for review. */
export async function POST(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const body = await request.json();
    const { studentId, text, subject } = body;
    if (!studentId || typeof studentId !== "string") {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }
    if (typeof text !== "string" || text.trim().length < 3 || text.length > 200) {
      return NextResponse.json({ error: "Describe the skill in 3-200 characters" }, { status: 400 });
    }

    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

    const draft = await normalizeSkillRequest({
      studentId,
      text: text.trim(),
      grade: student.grade,
      curriculum: student.curriculum,
      subjectHint: isSubject(subject) ? subject : undefined,
    });
    return NextResponse.json(draft);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to draft skill";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
