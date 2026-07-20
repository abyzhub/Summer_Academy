import { NextRequest, NextResponse } from "next/server";
import { updateDomainDifficultyManual } from "@/repositories/analytics.repository";

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { studentId, domain, difficulty } = body;

    if (!studentId || !domain || !difficulty) {
      return NextResponse.json({ error: "Missing required parameters: studentId, domain, difficulty" }, { status: 400 });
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
