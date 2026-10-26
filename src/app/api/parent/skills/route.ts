import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/lib/parent-session";
import { prisma } from "@/lib/prisma";
import { isSubject } from "@/lib/curriculum/frameworks";
import {
  addSkillToStudent,
  createCustomSkillForStudent,
  getStudentSkills,
} from "@/repositories/student-skill.repository";

/** GET /api/parent/skills?studentId=... — the child's skill list with progress. */
export async function GET(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  const studentId = request.nextUrl.searchParams.get("studentId");
  if (!studentId) return NextResponse.json({ error: "studentId is required" }, { status: 400 });

  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
  if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

  return NextResponse.json(await getStudentSkills(studentId));
}

/**
 * POST /api/parent/skills
 * - { studentId, skillId, focus? }      add an existing library skill
 * - { studentId, custom: {...}, focus? } save a reviewed custom skill draft
 */
export async function POST(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const body = await request.json();
    const { studentId, skillId, custom } = body;
    const focus = body.focus === true;

    if (!studentId || typeof studentId !== "string") {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }
    const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

    if (typeof skillId === "string" && skillId) {
      const skill = await prisma.skill.findUnique({ where: { id: skillId } });
      if (!skill) return NextResponse.json({ error: "Skill not found" }, { status: 404 });
      await addSkillToStudent(studentId, skillId, focus);
      return NextResponse.json(await getStudentSkills(studentId));
    }

    if (custom && typeof custom === "object") {
      const name = typeof custom.name === "string" ? custom.name.trim() : "";
      if (!name || name.length > 80) {
        return NextResponse.json({ error: "Skill name is required (max 80 characters)" }, { status: 400 });
      }
      if (!isSubject(custom.subject)) {
        return NextResponse.json({ error: "Choose a valid subject" }, { status: 400 });
      }
      const difficulty = Math.round(Number(custom.difficulty));
      const masteryThreshold = Math.round(Number(custom.masteryThreshold));
      if (!(difficulty >= 1 && difficulty <= 10) || !(masteryThreshold >= 50 && masteryThreshold <= 100)) {
        return NextResponse.json({ error: "Difficulty must be 1-10 and mastery target 50-100%" }, { status: 400 });
      }

      // Link suggested prerequisites to skills the child already has, by name
      const prerequisiteNames: string[] = Array.isArray(custom.prerequisiteNames) ? custom.prerequisiteNames.map(String) : [];
      const existing = await getStudentSkills(studentId);
      const prerequisiteSkillIds = prerequisiteNames
        .map((n) => n.trim().toLowerCase())
        .filter(Boolean)
        .map((n) => existing.find((s) => s.name.toLowerCase().includes(n) || n.includes(s.name.toLowerCase()))?.skillId)
        .filter((id): id is string => !!id);

      await createCustomSkillForStudent(
        studentId,
        {
          name,
          subject: custom.subject,
          description: typeof custom.description === "string" ? custom.description.trim().slice(0, 300) : "",
          difficulty,
          masteryThreshold,
          prerequisiteSkillIds: [...new Set(prerequisiteSkillIds)],
        },
        focus
      );
      return NextResponse.json(await getStudentSkills(studentId));
    }

    return NextResponse.json({ error: "Provide a skillId or a custom skill" }, { status: 400 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to add skill";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
