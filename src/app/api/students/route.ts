import { NextResponse } from "next/server";
import { getStudents } from "@/repositories/student.repository";

export async function GET() {
  try {
    const students = await getStudents();
    return NextResponse.json(students);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch students";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
