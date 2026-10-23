import { NextRequest, NextResponse } from "next/server";
import { verifyParentPin } from "@/repositories/settings.repository";
import {
  PARENT_COOKIE,
  createParentSessionToken,
  getPinLockoutRemainingMs,
  recordPinFailure,
  resetPinFailures,
} from "@/lib/parent-session";

export async function POST(request: NextRequest) {
  try {
    const lockoutMs = getPinLockoutRemainingMs();
    if (lockoutMs > 0) {
      return NextResponse.json(
        { isValid: false, error: `Too many attempts. Try again in ${Math.ceil(lockoutMs / 1000)}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { pin } = body;

    if (!pin || typeof pin !== "string") {
      return NextResponse.json({ error: "Pin is required" }, { status: 400 });
    }

    const isValid = await verifyParentPin(pin);
    if (!isValid) {
      recordPinFailure();
      return NextResponse.json({ isValid: false });
    }

    resetPinFailures();
    const { token, maxAge } = createParentSessionToken();
    const response = NextResponse.json({ isValid: true });
    response.cookies.set(PARENT_COOKIE, token, {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge,
    });
    return response;
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to verify pin";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete(PARENT_COOKIE);
  return response;
}
