import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const PARENT_COOKIE = "parent_session";
const SESSION_TTL_SECONDS = 60 * 60 * 4; // 4 hours

// Next.js bundles route handlers and pages separately, so per-process state lives on globalThis
// to be shared between them (module-level variables would differ per bundle).
const sessionState = globalThis as typeof globalThis & {
  __parentSessionSecret?: string;
  __parentPinLockout?: { failureCount: number; lockedUntil: number };
};

// Falls back to a per-process secret: sessions simply expire when the server restarts.
const SECRET = process.env.PARENT_SESSION_SECRET || (sessionState.__parentSessionSecret ??= randomBytes(32).toString("hex"));

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("hex");
}

export function createParentSessionToken(): { token: string; maxAge: number } {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = String(expiresAt);
  return { token: `${payload}.${sign(payload)}`, maxAge: SESSION_TTL_SECONDS };
}

export function isValidParentSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  const expected = Buffer.from(sign(payload), "hex");
  const actual = Buffer.from(signature, "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;

  const expiresAt = Number(payload);
  return Number.isFinite(expiresAt) && expiresAt > Date.now() / 1000;
}

export async function isParentAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return isValidParentSessionToken(store.get(PARENT_COOKIE)?.value);
}

/** Returns a 401 response when the request has no valid parent session, otherwise null. */
export async function requireParent(): Promise<NextResponse | null> {
  if (await isParentAuthenticated()) return null;
  return NextResponse.json({ error: "Parent PIN verification required" }, { status: 401 });
}

// --- Brute-force protection for PIN verification (in-memory, single server process) ---
const MAX_FAILURES = 5;
const LOCKOUT_MS = 60 * 1000;
const lockout = (sessionState.__parentPinLockout ??= { failureCount: 0, lockedUntil: 0 });

export function getPinLockoutRemainingMs(): number {
  return Math.max(0, lockout.lockedUntil - Date.now());
}

export function recordPinFailure() {
  lockout.failureCount += 1;
  if (lockout.failureCount >= MAX_FAILURES) {
    lockout.lockedUntil = Date.now() + LOCKOUT_MS;
    lockout.failureCount = 0;
  }
}

export function resetPinFailures() {
  lockout.failureCount = 0;
  lockout.lockedUntil = 0;
}
