import { NextRequest, NextResponse } from "next/server";
import { deleteWorksheet } from "@/repositories/worksheet.repository";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await deleteWorksheet(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to delete worksheet";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
