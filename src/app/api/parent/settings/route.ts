import { NextRequest, NextResponse } from "next/server";
import { getSettings, updateSettings, SettingsUpdate } from "@/repositories/settings.repository";
import { requireParent } from "@/lib/parent-session";

export async function GET() {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    // Never expose the PIN itself
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { parentPin, ...settings } = await getSettings();
    return NextResponse.json(settings);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch settings";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const denied = await requireParent();
  if (denied) return denied;

  try {
    const body = await request.json();
    const update: SettingsUpdate = {};

    // An empty newPin means "keep the current PIN"
    if (body.newPin !== undefined && body.newPin !== "") {
      if (typeof body.newPin !== "string" || !/^\d{4}$/.test(body.newPin)) {
        return NextResponse.json({ error: "PIN must be exactly 4 digits" }, { status: 400 });
      }
      update.parentPin = body.newPin;
    }
    if (body.systemName !== undefined) {
      if (typeof body.systemName !== "string" || !body.systemName.trim()) {
        return NextResponse.json({ error: "System name cannot be empty" }, { status: 400 });
      }
      update.systemName = body.systemName.trim();
    }
    if (body.systemTheme !== undefined) {
      if (typeof body.systemTheme !== "string") {
        return NextResponse.json({ error: "Invalid theme" }, { status: 400 });
      }
      update.systemTheme = body.systemTheme;
    }
    if (body.volumeEnabled !== undefined) {
      if (typeof body.volumeEnabled !== "boolean") {
        return NextResponse.json({ error: "volumeEnabled must be a boolean" }, { status: 400 });
      }
      update.volumeEnabled = body.volumeEnabled;
    }
    if (body.localNetworkAccess !== undefined) {
      if (typeof body.localNetworkAccess !== "boolean") {
        return NextResponse.json({ error: "localNetworkAccess must be a boolean" }, { status: 400 });
      }
      update.localNetworkAccess = body.localNetworkAccess;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { parentPin, ...settings } = await updateSettings(update);
    return NextResponse.json(settings);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update settings";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
