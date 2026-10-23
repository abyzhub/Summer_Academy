import { NextRequest, NextResponse } from "next/server";
import { deleteWorksheet } from "@/repositories/worksheet.repository";
import { requireParent } from "@/lib/parent-session";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const { id } = await params;
    const archived = await deleteWorksheet(id);
    if (!archived) {
      return NextResponse.json({ error: "Worksheet not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to delete worksheet";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
