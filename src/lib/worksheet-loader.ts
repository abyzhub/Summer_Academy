import { 
  WorksheetDefinition, 
  QuestionDefinition, 
  SectionScore, 
  StudentAnswersMap 
} from "@/types/worksheet.types";
import summerMastery5th from "@/data/worksheets/summer_mastery_5th.json";
import juniorExplorer2nd from "@/data/worksheets/junior_explorer_2nd.json";

const JSON_WORKSHEETS: Record<string, WorksheetDefinition> = {
  "ws_summer_mastery_5th": summerMastery5th as unknown as WorksheetDefinition,
  "ws_junior_explorer_2nd": juniorExplorer2nd as unknown as WorksheetDefinition,
};

export function getWorksheetDefinitionById(id: string): WorksheetDefinition | null {
  if (JSON_WORKSHEETS[id]) {
    return JSON_WORKSHEETS[id];
  }
  return null;
}

export function getAllWorksheetDefinitions(): WorksheetDefinition[] {
  return Object.values(JSON_WORKSHEETS);
}

/**
 * Grade an entire multi-section worksheet attempt.
 */
export function evaluateWorksheetAttempt(
  worksheet: WorksheetDefinition,
  answers: StudentAnswersMap
): {
  totalScore: number;
  totalQuestions: number;
  totalPointsEarned: number;
  maxPossiblePoints: number;
  sectionScores: SectionScore[];
  questionResults: Record<string, { isCorrect: boolean; pointsEarned: number; feedback?: string }>;
} {
  let totalScore = 0;
  let totalQuestions = 0;
  let totalPointsEarned = 0;
  let maxPossiblePoints = 0;

  const sectionScores: SectionScore[] = [];
  const questionResults: Record<string, { isCorrect: boolean; pointsEarned: number; feedback?: string }> = {};

  for (const section of worksheet.sections) {
    let sectionScoreCount = 0;
    let sectionPointsEarned = 0;
    let sectionMaxPoints = 0;

    for (const q of section.questions) {
      totalQuestions += 1;
      sectionMaxPoints += q.points;
      maxPossiblePoints += q.points;

      const studentAns = answers[q.id];
      const isCorrect = isQuestionAnswerCorrect(q, studentAns);
      const pointsEarned = isCorrect ? q.points : 0;

      if (isCorrect) {
        totalScore += 1;
        sectionScoreCount += 1;
        sectionPointsEarned += q.points;
        totalPointsEarned += q.points;
      }

      questionResults[q.id] = {
        isCorrect,
        pointsEarned,
        feedback: isCorrect ? "Correct!" : q.explanation || "Review the solution and try again.",
      };
    }

    sectionScores.push({
      sectionId: section.id,
      title: section.title,
      subject: section.subject,
      score: sectionScoreCount,
      totalQuestions: section.questions.length,
      pointsEarned: sectionPointsEarned,
      maxPoints: sectionMaxPoints,
    });
  }

  return {
    totalScore,
    totalQuestions,
    totalPointsEarned,
    maxPossiblePoints,
    sectionScores,
    questionResults,
  };
}

export interface ParsedValue {
  numericValue: number;
  timeInHours?: number;
  timeInMinutes?: number;
}

const NUM = String.raw`-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|-?\.\d+`;

function toNumber(raw: string): number {
  return parseFloat(raw.replace(/,/g, ""));
}

/**
 * Parses a student's or answer key's numeric value. Supports plain numbers, thousands separators,
 * fractions ("3/4", "1 3/4"), currency/percent, units ("50 km", "83 apples") and times ("3:30", "3 hr 30 min").
 * Returns null for anything ambiguous rather than guessing (e.g. "3 or 4").
 */
export function parseNumericOrTimeValue(raw: unknown): ParsedValue | null {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? { numericValue: raw } : null;

  let str = String(raw).trim().toLowerCase().replace(/\s+/g, " ");
  if (!str) return null;

  // Strip leading currency symbols and trailing full stop
  str = str.replace(/^[$€£]\s*/, "").replace(/\.$/, "");

  // 1. Plain number, optionally with thousands separators / percent / currency suffix
  const plain = str.match(new RegExp(`^(${NUM})\\s*(%|euros?|dollars?|pounds?)?$`));
  if (plain) return { numericValue: toNumber(plain[1]) };

  // 2. Fractions and mixed numbers: "3/4", "1 3/4"
  const frac = str.match(/^(-?\d+ )?(-?\d+)\s*\/\s*(\d+)$/);
  if (frac) {
    const whole = frac[1] ? parseInt(frac[1], 10) : 0;
    const num = parseInt(frac[2], 10);
    const den = parseInt(frac[3], 10);
    if (den === 0) return null;
    const value = whole < 0 ? whole - num / den : whole + num / den;
    return { numericValue: value };
  }

  // 3. Clock format H:MM or H:MM:SS
  const colonMatch = str.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (colonMatch) {
    const hrs = parseInt(colonMatch[1], 10);
    const mins = parseInt(colonMatch[2], 10);
    const secs = colonMatch[3] ? parseInt(colonMatch[3], 10) : 0;
    const minutes = hrs * 60 + mins + secs / 60;
    return { numericValue: minutes / 60, timeInHours: minutes / 60, timeInMinutes: minutes };
  }

  // 4. Durations: "3 hr 30 min", "3h 30m", "3 hours", "45 mins".
  //    A bare "m" only counts as minutes after an hour component ("50 m" is metres).
  const duration =
    str.match(/^(\d+(?:\.\d+)?) ?(?:hours?|hrs?|h)(?: (?:and )?(\d+(?:\.\d+)?) ?(?:minutes?|mins?|m))?$/) ||
    str.match(/^()(\d+(?:\.\d+)?) ?(?:minutes?|mins?)$/);
  if (duration) {
    const hrs = duration[1] ? parseFloat(duration[1]) : 0;
    const mins = duration[2] ? parseFloat(duration[2]) : 0;
    const minutes = hrs * 60 + mins;
    return { numericValue: minutes / 60, timeInHours: minutes / 60, timeInMinutes: minutes };
  }

  // 5. Number followed by a unit word or words: "50 km", "83 apples", "12 cm squared"
  const withUnit = str.match(new RegExp(`^(${NUM}) ?([a-z]+(?: [a-z]+)*)$`));
  if (withUnit) return { numericValue: toNumber(withUnit[1]) };

  return null;
}

const DEFAULT_NUMERIC_TOLERANCE = 1e-6;
const TIME_TOLERANCE_MINUTES = 0.5;

/** Compares two parsed values, converting between durations and plain numbers where one side is a time. */
function parsedValuesMatch(ans: ParsedValue, target: ParsedValue, tolerance: number): boolean {
  const ansIsTime = ans.timeInMinutes !== undefined;
  const targetIsTime = target.timeInMinutes !== undefined;

  if (ansIsTime && targetIsTime) {
    return Math.abs(ans.timeInMinutes! - target.timeInMinutes!) <= TIME_TOLERANCE_MINUTES;
  }
  if (ansIsTime) {
    // Target "210" (minutes) or "3.5" (hours) vs student "3 hr 30 min"
    return (
      Math.abs(ans.timeInMinutes! - target.numericValue) <= TIME_TOLERANCE_MINUTES ||
      Math.abs(ans.timeInHours! - target.numericValue) <= Math.max(tolerance, 0.01)
    );
  }
  if (targetIsTime) {
    return (
      Math.abs(ans.numericValue - target.timeInMinutes!) <= TIME_TOLERANCE_MINUTES ||
      Math.abs(ans.numericValue - target.timeInHours!) <= Math.max(tolerance, 0.01)
    );
  }
  return Math.abs(ans.numericValue - target.numericValue) <= tolerance;
}

function normalizeText(val: unknown): string {
  return String(val ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"');
}

/** Removes an "A) ", "b. ", "C: " style option prefix. */
function stripOptionLetter(val: string): string {
  return val.replace(/^[a-d][).:]\s+/, "");
}

function hasValue(val: unknown): boolean {
  return val !== undefined && val !== null && val !== "";
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
}

/**
 * Evaluate single question answer correctness.
 */
export function isQuestionAnswerCorrect(q: QuestionDefinition, answer: unknown): boolean {
  if (!hasValue(answer)) return false;
  const qAny = q as unknown as Record<string, unknown>;
  const blanks = (qAny.blanks as Array<Record<string, unknown>>) || [];

  switch (q.type) {
    case "MULTIPLE_CHOICE": {
      if (typeof answer !== "string") return false;
      const rawTarget = hasValue(q.correctAnswer) ? q.correctAnswer : blanks[0]?.correctAnswer;
      if (!hasValue(rawTarget)) return false;

      const val = stripOptionLetter(normalizeText(answer));
      const target = normalizeText(rawTarget);
      if (!val) return false;

      if (val === stripOptionLetter(target)) return true;

      // Answer key given as an option letter ("B" / "b)") – resolve it to the option text
      const letter = target.match(/^([a-d])(?:[).:])?$/);
      const options = Array.isArray(q.options) ? q.options : [];
      if (letter && options.length > 0) {
        const option = options["abcd".indexOf(letter[1])];
        if (option !== undefined && stripOptionLetter(normalizeText(option)) === val) return true;
      }

      return false;
    }

    case "FILL_IN_BLANK": {
      if (typeof answer !== "object" || answer === null) return false;
      const ansObj = answer as Record<string, unknown>;
      const qBlanks = q.blanks || [];
      if (qBlanks.length === 0) return false;

      return qBlanks.every((blank) => {
        const val = normalizeText(ansObj[blank.id]);
        if (!val) return false;

        const validOptions = [blank.correctAnswer, ...(blank.acceptableAnswers || [])]
          .filter(hasValue)
          .map((opt) => normalizeText(opt));
        if (validOptions.includes(val)) return true;

        const studentParsed = parseNumericOrTimeValue(val);
        if (!studentParsed) return false;
        return validOptions.some((opt) => {
          const optParsed = parseNumericOrTimeValue(opt);
          return optParsed !== null && parsedValuesMatch(studentParsed, optParsed, DEFAULT_NUMERIC_TOLERANCE);
        });
      });
    }

    case "PARAGRAPH_ANSWER": {
      // Local fallback only; subjective answers are graded by the AI grader when configured
      const text = typeof answer === "string" ? answer.trim() : "";
      return wordCount(text) >= (q.minWords || 5);
    }

    case "MATCHING": {
      if (typeof answer !== "object" || answer === null) return false;
      const ansObj = answer as Record<string, unknown>;
      const pairs = q.pairs || [];
      if (pairs.length === 0) return false;
      return pairs.every((pair) => {
        const selected = normalizeText(ansObj[pair.id]);
        return selected !== "" && selected === normalizeText(pair.right);
      });
    }

    case "ORDERING": {
      if (!Array.isArray(answer)) return false;
      const correctOrder = q.correctOrder || [];
      if (correctOrder.length === 0 || answer.length !== correctOrder.length) return false;
      return answer.every((val, idx) => normalizeText(val) === normalizeText(correctOrder[idx]));
    }

    case "NUMBER_INPUT": {
      const rawTarget = hasValue(q.correctAnswer) ? q.correctAnswer : blanks[0]?.correctAnswer;
      if (!hasValue(rawTarget)) return false;
      if (typeof answer !== "string" && typeof answer !== "number") return false;

      const normAns = normalizeText(answer);
      const normTarget = normalizeText(rawTarget);
      if (!normAns) return false;
      if (normAns === normTarget) return true;

      const parsedAns = parseNumericOrTimeValue(normAns);
      const parsedTarget = parseNumericOrTimeValue(rawTarget);
      if (!parsedAns || !parsedTarget) return false;

      const tolerance = typeof q.tolerance === "number" && q.tolerance >= 0 ? q.tolerance : DEFAULT_NUMERIC_TOLERANCE;
      return parsedValuesMatch(parsedAns, parsedTarget, tolerance);
    }

    case "LONG_TEXT": {
      // Local fallback only; subjective answers are graded by the AI grader when configured
      const text = typeof answer === "string" ? answer.trim() : "";
      return wordCount(text) >= (q.minWords || 15);
    }

    default:
      return false;
  }
}
