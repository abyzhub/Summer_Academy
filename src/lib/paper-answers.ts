import { QuestionDefinition, StudentAnswersMap, WorksheetSection } from "@/types/worksheet.types";

/**
 * Paper mode: how each question is answered on paper, and how handwriting read from a photo
 * is turned back into the same answer shapes the on-screen worksheet produces.
 * Shared by the print page, the on-screen paper view and the scan API, so labels always match.
 */

export const LETTERS = "ABCDEFGHIJKLMNOP";

export type SlotKind = "letter" | "word" | "number" | "letter-sequence" | "sentences";

export interface AnswerSlot {
  label: string; // What the child writes next to the answer: "3", "5a", "7.2"
  questionId: string;
  questionNumber: number;
  kind: SlotKind;
  partId?: string; // Blank id (fill-in) or pair id (matching)
  hint: string; // Short description for the reader model
}

export interface NumberedQuestion {
  number: number;
  sectionTitle: string;
  question: QuestionDefinition;
}

export function numberQuestions(sections: WorksheetSection[]): NumberedQuestion[] {
  let n = 0;
  return sections.flatMap((sec) => sec.questions.map((question) => ({ number: ++n, sectionTitle: sec.title, question })));
}

/** Blank ids in the order they appear in the template (falls back to the blanks list). */
export function blankOrder(q: QuestionDefinition): string[] {
  if (q.type !== "FILL_IN_BLANK") return [];
  let bare = 0;
  const fromTemplate = (q.template || "").match(/\[blank\d*\]/gi)?.map((t) => {
    const id = t.slice(1, -1).toLowerCase();
    return id === "blank" ? `blank${++bare}` : id;
  });
  const ids = fromTemplate && fromTemplate.length > 0 ? fromTemplate : (q.blanks || []).map((b) => b.id);
  return [...new Set(ids)];
}

export function blankLabel(questionNumber: number, index: number, total: number): string {
  return total > 1 ? `${questionNumber}${LETTERS[index].toLowerCase()}` : `${questionNumber}`;
}

/** Instruction shown to the child for how to write this question's answer on paper. */
export function paperInstruction(q: QuestionDefinition): string {
  switch (q.type) {
    case "MULTIPLE_CHOICE":
      return "Write the letter of your answer.";
    case "FILL_IN_BLANK":
      return blankOrder(q).length > 1 ? "Write the word for each lettered blank." : "Write the missing word.";
    case "NUMBER_INPUT":
      return "Write the number.";
    case "MATCHING":
      return "For each number, write the letter that matches it.";
    case "ORDERING":
      return "Write the letters in the right order, e.g. B, D, A, C.";
    case "PARAGRAPH_ANSWER":
    case "LONG_TEXT":
      return "Write your answer in full sentences.";
    default:
      return "Write your answer.";
  }
}

export function buildAnswerSlots(sections: WorksheetSection[]): AnswerSlot[] {
  return numberQuestions(sections).flatMap(({ number, question: q }): AnswerSlot[] => {
    const base = { questionId: q.id, questionNumber: number };
    const text = q.text.slice(0, 120);
    switch (q.type) {
      case "MULTIPLE_CHOICE":
        return [{ ...base, label: `${number}`, kind: "letter" as const, hint: `multiple choice letter A-${LETTERS[Math.max(0, (q.options || []).length - 1)]}` }];
      case "FILL_IN_BLANK": {
        const ids = blankOrder(q);
        return ids.map((id, i) => ({ ...base, label: blankLabel(number, i, ids.length), kind: "word" as const, partId: id, hint: `missing word in: ${(q.template || text).slice(0, 120)}` }));
      }
      case "NUMBER_INPUT":
        return [{ ...base, label: `${number}`, kind: "number" as const, hint: `number answer to: ${text}` }];
      case "MATCHING":
        return (q.pairs || []).map((p, i) => ({ ...base, label: `${number}.${i + 1}`, kind: "letter" as const, partId: p.id, hint: `matching letter for "${p.left}"` }));
      case "ORDERING":
        return [{ ...base, label: `${number}`, kind: "letter-sequence" as const, hint: `order of letters A-${LETTERS[Math.max(0, (q.items || []).length - 1)]}` }];
      default:
        return [{ ...base, label: `${number}`, kind: "sentences" as const, hint: `written answer to: ${text}` }];
    }
  });
}

export interface SlotReading {
  text: string;
  uncertain: boolean;
}

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "");

/** Letter written on paper ("B", "b)", "(c)") -> index, or -1. */
function letterIndex(raw: string): number {
  const m = raw.trim().match(/^\(?([A-Pa-p])[).:]?$/);
  return m ? LETTERS.indexOf(m[1].toUpperCase()) : -1;
}

/**
 * Converts slot readings into answers keyed by question id, in the same shapes as on-screen answers.
 * Questions with any uncertain or uninterpretable part are reported so the child can check them.
 */
export function readingsToAnswers(
  sections: WorksheetSection[],
  readings: Record<string, SlotReading>
): { answers: StudentAnswersMap; uncertainQuestionIds: string[]; display: Record<string, string> } {
  const slots = buildAnswerSlots(sections);
  const answers: StudentAnswersMap = {};
  const display: Record<string, string> = {};
  const uncertain = new Set<string>();

  for (const { question: q } of numberQuestions(sections)) {
    const mine = slots.filter((s) => s.questionId === q.id);
    const read = (label: string) => readings[label] ?? { text: "", uncertain: true };
    if (mine.some((s) => read(s.label).uncertain)) uncertain.add(q.id);
    display[q.id] = mine.map((s) => (mine.length > 1 ? `${s.label}: ` : "") + (read(s.label).text || "—")).join("  ");

    switch (q.type) {
      case "MULTIPLE_CHOICE": {
        const raw = read(mine[0].label).text;
        const options = q.options || [];
        const idx = letterIndex(raw);
        const byText = options.find((o) => normalize(o) === normalize(raw));
        if (idx >= 0 && idx < options.length) answers[q.id] = options[idx];
        else if (byText) answers[q.id] = byText;
        else {
          answers[q.id] = raw;
          if (raw) uncertain.add(q.id); // Not a valid letter: let the child pick
        }
        break;
      }
      case "FILL_IN_BLANK":
        answers[q.id] = Object.fromEntries(mine.map((s) => [s.partId!, read(s.label).text]));
        break;
      case "MATCHING": {
        const right = q.rightOptions || [];
        const value: Record<string, string> = {};
        for (const s of mine) {
          const idx = letterIndex(read(s.label).text);
          if (idx >= 0 && idx < right.length) value[s.partId!] = right[idx];
          else if (read(s.label).text) uncertain.add(q.id);
        }
        answers[q.id] = value;
        break;
      }
      case "ORDERING": {
        const items = q.items || [];
        const raw = read(mine[0].label).text;
        const letters = (raw.toUpperCase().match(/[A-P]/g) || []).map((l) => LETTERS.indexOf(l));
        const valid = letters.length === items.length && new Set(letters).size === letters.length && letters.every((i) => i < items.length);
        if (valid) answers[q.id] = letters.map((i) => items[i]);
        else if (raw) uncertain.add(q.id);
        break;
      }
      default:
        answers[q.id] = read(mine[0].label).text;
    }
  }

  return { answers, uncertainQuestionIds: [...uncertain], display };
}
