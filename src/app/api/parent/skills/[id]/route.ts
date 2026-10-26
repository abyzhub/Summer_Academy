import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/lib/parent-session";
import { prisma } from "@/lib/prisma";
import { removeStudentSkill, updateStudentSkill, SkillStatus } from "@/repositories/student-skill.repository";

const STATUSES: SkillStatus[] = ["LEARNING", "MASTERED", "PAUSED"];

/** PATCH /api/parent/skills/:studentSkillId { focus?, status? } */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const { id } = await params;
    const body = await request.json();
    if (body.focus !== undefined && typeof body.focus !== "boolean") {
      return NextResponse.json({ error: "focus must be a boolean" }, { status: 400 });
    }
    if (body.status !== undefined && !STATUSES.includes(body.status)) {
      return NextResponse.json({ error: `status must be one of ${STATUSES.join(", ")}` }, { status: 400 });
    }
    const existing = await prisma.studentSkill.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Skill not found" }, { status: 404 });

    return NextResponse.json(await updateStudentSkill(id, { focus: body.focus, status: body.status }));
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update skill";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/** DELETE removes a parent-added skill; baseline skills are paused instead. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const { id } = await params;
    const result = await removeStudentSkill(id);
    if (!result) return NextResponse.json({ error: "Skill not found" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to remove skill";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
