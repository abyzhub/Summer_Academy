import { NextRequest, NextResponse } from "next/server";
import { updateDomainDifficultyManual } from "@/repositories/analytics.repository";
import { requireParent } from "@/lib/parent-session";
import { ALL_LEARNING_DOMAINS } from "@/lib/learning-engine";
import { prisma } from "@/lib/prisma";

const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced", "Challenge"];

export async function PUT(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const body = await request.json();
    const { studentId, domain, difficulty } = body;

    if (!studentId || !domain || !difficulty) {
      return NextResponse.json({ error: "Missing required parameters: studentId, domain, difficulty" }, { status: 400 });
    }
    if (!DIFFICULTIES.includes(difficulty)) {
      return NextResponse.json({ error: `difficulty must be one of ${DIFFICULTIES.join(", ")}` }, { status: 400 });
    }
    if (!(ALL_LEARNING_DOMAINS as string[]).includes(domain)) {
      return NextResponse.json({ error: "Unknown domain" }, { status: 400 });
    }
    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const updated = await updateDomainDifficultyManual(studentId, domain, difficulty);

    return NextResponse.json({
      success: true,
      domainAnalytics: updated,
      message: `Difficulty for ${domain} set to ${difficulty} via Parent Override.`,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update domain difficulty";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
