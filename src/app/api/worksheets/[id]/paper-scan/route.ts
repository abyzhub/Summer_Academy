import { NextRequest, NextResponse } from "next/server";
import { getWorksheetById } from "@/repositories/worksheet.repository";
import { toPublicSections, worksheetSeed } from "@/lib/worksheet-public";
import { buildAnswerSlots, readingsToAnswers } from "@/lib/paper-answers";
import { readPaperAnswers } from "@/lib/services/paper-reader.service";
import { openai } from "@/lib/openai";

const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * POST multipart { studentId, photos[] } — reads handwritten answers from photos of a paper worksheet.
 * Photos are processed in memory and never stored. Returns answers in the on-screen answer format,
 * plus which questions the child should double-check.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: worksheetId } = await params;
    const form = await request.formData();
    const studentId = form.get("studentId");
    const photos = form.getAll("photos").filter((p): p is File => p instanceof File);

    if (typeof studentId !== "string" || !studentId) {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }
    if (photos.length === 0 || photos.length > MAX_IMAGES) {
      return NextResponse.json({ error: `Add 1 to ${MAX_IMAGES} photos of your answers` }, { status: 400 });
    }
    for (const photo of photos) {
      if (!IMAGE_TYPES.includes(photo.type)) {
        return NextResponse.json({ error: "Photos must be JPEG, PNG or WebP" }, { status: 400 });
      }
      if (photo.size > MAX_IMAGE_BYTES) {
        return NextResponse.json({ error: "A photo is too large (max 8 MB)" }, { status: 400 });
      }
    }

    const worksheet = await getWorksheetById(worksheetId, { studentId });
    if (!worksheet) return NextResponse.json({ error: "Worksheet not found" }, { status: 404 });

    // Same seeded view the child saw (on paper or screen), so letters map to the same options
    const sections = toPublicSections(worksheet.sections, worksheetSeed(studentId, worksheetId));
    const slots = buildAnswerSlots(sections);

    const images = await Promise.all(
      photos.map(async (p) => `data:${p.type};base64,${Buffer.from(await p.arrayBuffer()).toString("base64")}`)
    );
    const readings = await readPaperAnswers({ studentId, worksheetTitle: worksheet.title, slots, images });
    const { answers, uncertainQuestionIds, display } = readingsToAnswers(sections, readings);

    return NextResponse.json({ answers, uncertainQuestionIds, display, aiEnabled: !!openai });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to read answers";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
