import { NextRequest, NextResponse } from "next/server";
import { getStudentDomainAnalytics } from "@/repositories/analytics.repository";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: studentId } = await params;
    const analytics = await getStudentDomainAnalytics(studentId);
    return NextResponse.json(analytics);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch analytics";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
