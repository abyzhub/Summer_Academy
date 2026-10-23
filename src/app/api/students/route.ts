import { NextRequest, NextResponse } from "next/server";
import { getStudents, createStudent, StudentLimitError } from "@/repositories/student.repository";
import { requireParent } from "@/lib/parent-session";

export async function GET() {
  try {
    const students = await getStudents();
    return NextResponse.json(students);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch students";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const body = await request.json();
    const { name, grade } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Nickname is required" }, { status: 400 });
    }
    if (grade !== undefined && (typeof grade !== "string" || !grade.trim())) {
      return NextResponse.json({ error: "Invalid grade" }, { status: 400 });
    }

    const student = await createStudent(name.trim(), grade?.trim() || "2nd Class");
    return NextResponse.json(student);
  } catch (error) {
    if (error instanceof StudentLimitError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const msg = error instanceof Error ? error.message : "Failed to create student profile";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
