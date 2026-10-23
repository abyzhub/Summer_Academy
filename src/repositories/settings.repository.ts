import { timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";

export async function getSettings() {
  const settings = await prisma.settings.findUnique({
    where: { id: "singleton" },
  });

  if (!settings) {
    return prisma.settings.create({
      data: {
        id: "singleton",
        parentPin: "1234",
        systemName: "Dad's Summer Academy",
        systemTheme: "system",
        volumeEnabled: true,
        localNetworkAccess: true,
      },
    });
  }

  return settings;
}

export type SettingsUpdate = {
  parentPin?: string;
  systemName?: string;
  systemTheme?: string;
  volumeEnabled?: boolean;
  localNetworkAccess?: boolean;
};

export async function updateSettings(data: SettingsUpdate) {
  // Ensure the singleton row exists before updating
  await getSettings();
  return prisma.settings.update({
    where: { id: "singleton" },
    data,
  });
}

export async function verifyParentPin(pin: string): Promise<boolean> {
  const settings = await getSettings();
  const expected = Buffer.from(settings.parentPin);
  const actual = Buffer.from(pin);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
