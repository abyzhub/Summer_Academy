import { QuestionDefinition, WorksheetSection } from "@/types/worksheet.types";

/** Correct solution and explanation for one question, revealed only after an attempt is submitted. */
export interface QuestionSolution {
  answer: string;
  explanation?: string;
}

/** Small deterministic PRNG (mulberry32) seeded from a string, so a given seed always shuffles the same way. */
function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number, mustDifferFrom?: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Never present the solved order, otherwise an untouched question would already be "correct"
  const reference = mustDifferFrom || items;
  if (copy.length > 1 && copy.every((item, idx) => item === reference[idx])) {
    copy.push(copy.shift()!);
  }
  return copy;
}

/**
 * Removes everything that reveals an answer (correct answers, blank keys, pair matches, correct order,
 * explanations, sample answers) so sections can be sent to the browser while a worksheet is in progress.
 * Matching options and ordering items are shuffled here on the server, which also avoids hydration mismatches.
 * The shuffle is seeded (e.g. by student + worksheet) so the same letters A, B, C… mean the same thing on a
 * printout, on screen and when a photo of paper answers is read back.
 */
export function toPublicSections(sections: WorksheetSection[], seed = "default"): WorksheetSection[] {
  return sections.map((sec) => ({
    ...sec,
    questions: sec.questions.map((q) => toPublicQuestion(q, seededRandom(`${seed}:${q.id}`))),
  }));
}

/** Seed used for a student's view of a worksheet. */
export function worksheetSeed(studentId: string, worksheetId: string): string {
  return `${studentId}:${worksheetId}`;
}

function toPublicQuestion(q: QuestionDefinition, random: () => number): QuestionDefinition {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { explanation, ...rest } = q as QuestionDefinition & Record<string, unknown>;
  const base = { ...rest } as Record<string, unknown>;
  delete base.correctAnswer;
  delete base.sampleAnswer;
  delete base.correctOrder;
  delete base.acceptableAnswers;
  delete base.solutionExpression;

  switch (q.type) {
    case "FILL_IN_BLANK":
      return {
        ...base,
        blanks: (q.blanks || []).map((b) => ({ id: b.id, baseVerb: b.baseVerb, hint: b.hint, correctAnswer: "" })),
      } as unknown as QuestionDefinition;
    case "MATCHING": {
      const pairs = q.pairs || [];
      return {
        ...base,
        pairs: pairs.map((p) => ({ id: p.id, left: p.left, right: "" })),
        rightOptions: shuffle(Array.from(new Set(pairs.map((p) => p.right))), random),
      } as unknown as QuestionDefinition;
    }
    case "ORDERING": {
      const items = q.items || [];
      return { ...base, items: shuffle(items, random, q.correctOrder) } as unknown as QuestionDefinition;
    }
    default:
      return base as unknown as QuestionDefinition;
  }
}

/** Builds the human-readable solution for every question, for the post-submission review screen. */
export function buildSolutions(sections: WorksheetSection[]): Record<string, QuestionSolution> {
  const solutions: Record<string, QuestionSolution> = {};
  for (const sec of sections) {
    for (const q of sec.questions) {
      solutions[q.id] = { answer: formatSolution(q), explanation: q.explanation };
    }
  }
  return solutions;
}

function formatSolution(q: QuestionDefinition): string {
  switch (q.type) {
    case "MULTIPLE_CHOICE":
    case "NUMBER_INPUT": {
      const unit = q.type === "NUMBER_INPUT" && q.unit ? ` ${q.unit}` : "";
      return q.correctAnswer !== undefined && q.correctAnswer !== null ? `${q.correctAnswer}${unit}` : "";
    }
    case "FILL_IN_BLANK":
      return (q.blanks || []).map((b) => b.correctAnswer).join(", ");
    case "MATCHING":
      return (q.pairs || []).map((p) => `${p.left} ➔ ${p.right}`).join("; ");
    case "ORDERING":
      return (q.correctOrder || []).join(" → ");
    case "PARAGRAPH_ANSWER":
      return q.sampleAnswer ? `Example answer: ${q.sampleAnswer}` : "Open-ended answer – see feedback.";
    case "LONG_TEXT":
      return "Open-ended answer – see feedback.";
    default:
      return "";
  }
}
