import { NextRequest, NextResponse } from "next/server";
import { getStudentDomainAnalytics } from "@/repositories/analytics.repository";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: studentId } = await params;
    const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    const analytics = await getStudentDomainAnalytics(studentId);
    return NextResponse.json(analytics);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch analytics";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
