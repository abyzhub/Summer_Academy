import { NextRequest, NextResponse } from "next/server";
import { verifyParentPin } from "@/repositories/settings.repository";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { pin } = body;

    if (!pin) {
      return NextResponse.json({ error: "Pin is required" }, { status: 400 });
    }

    const isValid = await verifyParentPin(pin);
    return NextResponse.json({ isValid });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to verify pin";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
