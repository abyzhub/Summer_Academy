import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/lib/parent-session";
import { searchSkillLibrary } from "@/repositories/student-skill.repository";

/** GET /api/parent/skills/library?q=multiplication&studentId=... — search every framework, grade and custom skill. */
export async function GET(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  const q = request.nextUrl.searchParams.get("q") || "";
  const studentId = request.nextUrl.searchParams.get("studentId") || undefined;
  if (q.trim().length < 2) return NextResponse.json([]);
  return NextResponse.json(await searchSkillLibrary(q.slice(0, 100), studentId));
}
