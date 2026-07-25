import { NextRequest, NextResponse } from "next/server";
import { getStudentById, updateStudentTheme, updateStudentProfile } from "@/repositories/student.repository";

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

    const updated = await updateStudentProfile(id, name.trim(), grade?.trim() || "2nd Class");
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

    if (!primaryColor || isDark === undefined || !fontPreference) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const theme = await updateStudentTheme(id, primaryColor, isDark, fontPreference);
    return NextResponse.json(theme);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update theme";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
