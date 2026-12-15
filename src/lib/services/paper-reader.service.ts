import { callOpenAIAndLog, openai } from "@/lib/openai";
import { AnswerSlot, SlotReading } from "@/lib/paper-answers";

const KIND_GUIDE: Record<AnswerSlot["kind"], string> = {
  letter: "a single letter",
  word: "a word or short phrase",
  number: "a number (may include a unit, fraction or decimal)",
  "letter-sequence": "a sequence of letters separated by commas or spaces",
  sentences: "one or more handwritten sentences",
};

/**
 * Reads a child's handwritten answers from photos of their paper.
 * The model only transcribes: it is never given the answer key, so it can't "correct" a child's answer
 * towards the right one. Every slot comes back, flagged uncertain when the model isn't sure.
 * Without an API key all slots come back empty and uncertain, so the child types them in instead.
 */
export async function readPaperAnswers(options: {
  studentId: string;
  worksheetTitle: string;
  slots: AnswerSlot[];
  images: string[]; // data: URLs
}): Promise<Record<string, SlotReading>> {
  const { studentId, worksheetTitle, slots, images } = options;
  const empty = () => Object.fromEntries(slots.map((s) => [s.label, { text: "", uncertain: true }]));
  if (!openai) return empty();

  const systemPrompt = `You read a primary school child's handwritten worksheet answers from photos.
TRANSCRIBE ONLY. Do not solve the questions, do not fix spelling, do not guess what the child "meant".

Each answer is labelled on the paper (e.g. "3", "5a", "7.2"). For every label in the list:
- "text": exactly what the child wrote for that label ("" if left blank or not found).
- "uncertain": true if the handwriting is unclear, the label is hard to find, there are crossings-out you can't resolve, or you are not confident. Be honest: when in doubt, mark uncertain.
Ignore anything printed (question text, instructions); only read the child's handwriting.
Pages may be in any order, rotated or photographed at an angle.

Return JSON: {"answers": {"<label>": {"text": "", "uncertain": false}}}`;

  const userPrompt = `Worksheet: ${worksheetTitle}
Answer labels to read (label: expected kind — context):
${slots.map((s) => `${s.label}: ${KIND_GUIDE[s.kind]} — ${s.hint}`).join("\n")}`;

  try {
    const response = await callOpenAIAndLog({
      service: "PaperReader",
      studentId,
      systemPrompt,
      userPrompt,
      jsonFormat: true,
      images,
    });
    const parsed = JSON.parse(response) as { answers?: Record<string, { text?: unknown; uncertain?: unknown }> };
    const result = empty();
    for (const slot of slots) {
      const r = parsed.answers?.[slot.label];
      if (!r) continue; // Missing label stays uncertain
      const text = typeof r.text === "string" ? r.text.trim().slice(0, 2000) : "";
      result[slot.label] = { text, uncertain: r.uncertain === true };
    }
    return result;
  } catch (err) {
    console.error("Paper reading failed; child will enter answers manually.", err);
    return empty();
  }
}
