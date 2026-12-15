import { NextRequest, NextResponse } from "next/server";
import { getStudentById, updateStudentTheme, updateStudentProfile } from "@/repositories/student.repository";
import { isParentAuthenticated } from "@/lib/parent-session";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const student = await getStudentById(id);
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    return NextResponse.json(student);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch student";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, grade } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Invalid student nickname" }, { status: 400 });
    }
    if (grade !== undefined && (typeof grade !== "string" || !grade.trim())) {
      return NextResponse.json({ error: "Invalid grade" }, { status: 400 });
    }

    const student = await getStudentById(id);
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Kids can rename themselves, but only a parent may change the grade (it controls which worksheets they get)
    const gradeChanged = typeof grade === "string" && grade.trim() !== student.grade;
    if (gradeChanged && !(await isParentAuthenticated())) {
      return NextResponse.json({ error: "Parent PIN verification required to change grade" }, { status: 401 });
    }

    const updated = await updateStudentProfile(id, name.trim(), gradeChanged ? grade.trim() : undefined);
    return NextResponse.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update profile";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { primaryColor, isDark, fontPreference } = body;

    if (typeof primaryColor !== "string" || !primaryColor || typeof isDark !== "boolean" || typeof fontPreference !== "string" || !fontPreference) {
      return NextResponse.json({ error: "primaryColor, isDark (boolean) and fontPreference are required" }, { status: 400 });
    }

    const student = await getStudentById(id);
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const theme = await updateStudentTheme(id, primaryColor, isDark, fontPreference);
    return NextResponse.json(theme);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update theme";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
