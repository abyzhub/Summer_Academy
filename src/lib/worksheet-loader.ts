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

export function parseNumericOrTimeValue(raw: unknown): ParsedValue | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const str = String(raw).trim().toLowerCase();
  if (!str) return null;

  // 1. Check plain number (e.g. "3.5", "210", "-5")
  if (/^-?\d+(?:\.\d+)?$/.test(str)) {
    const num = parseFloat(str);
    return { numericValue: num };
  }

  // 2. Check colon format H:MM or H:MM:SS (e.g. "3:30", "03:30")
  const colonMatch = str.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (colonMatch) {
    const hrs = parseInt(colonMatch[1], 10);
    const mins = parseInt(colonMatch[2], 10);
    const secs = colonMatch[3] ? parseInt(colonMatch[3], 10) : 0;
    const hours = hrs + mins / 60 + secs / 3600;
    const minutes = hrs * 60 + mins + secs / 60;
    return {
      numericValue: hours,
      timeInHours: hours,
      timeInMinutes: minutes,
    };
  }

  // 3. Check text format with hours and/or minutes (e.g. "3 hr 30 min", "3 hours 30 mins", "3h 30m", "3 hrs 30 minutes")
  const hrMinRegex = /^(?:(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h))\s*(?:(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m))?$/i;
  const minOnlyRegex = /^(?:(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h))?\s*(?:(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m))$/i;
  const match = (str.includes("h") || str.includes("m")) ? (str.match(hrMinRegex) || str.match(minOnlyRegex)) : null;

  if (match && (match[1] !== undefined || match[2] !== undefined)) {
    const hrs = match[1] ? parseFloat(match[1]) : 0;
    const mins = match[2] ? parseFloat(match[2]) : 0;
    if (!isNaN(hrs) && !isNaN(mins) && (hrs > 0 || mins > 0)) {
      const hours = hrs + mins / 60;
      const minutes = hrs * 60 + mins;
      return {
        numericValue: hours,
        timeInHours: hours,
        timeInMinutes: minutes,
      };
    }
  }

  // 4. Single unit match (e.g. "3.5 hours", "210 mins", "50 km", "$15")
  const singleUnitMatch = str.match(/^(-?\d+(?:\.\d+)?)\s*([a-z%$]+)?$/i);
  if (singleUnitMatch) {
    const num = parseFloat(singleUnitMatch[1]);
    const unit = (singleUnitMatch[2] || "").toLowerCase();
    if (!isNaN(num)) {
      if (unit.startsWith("min")) {
        return { numericValue: num, timeInHours: num / 60, timeInMinutes: num };
      }
      if (unit.startsWith("hr") || unit === "h" || unit.startsWith("hour")) {
        return { numericValue: num, timeInHours: num, timeInMinutes: num * 60 };
      }
      return { numericValue: num };
    }
  }

  // 5. Fallback first float match
  const firstNumMatch = str.match(/-?\d+(?:\.\d+)?/);
  if (firstNumMatch) {
    const num = parseFloat(firstNumMatch[0]);
    if (!isNaN(num)) {
      return { numericValue: num };
    }
  }

  return null;
}

/**
 * Evaluate single question answer correctness.
 */
export function isQuestionAnswerCorrect(q: QuestionDefinition, answer: unknown): boolean {
  if (answer === undefined || answer === null || answer === "") return false;

  switch (q.type) {
    case "MULTIPLE_CHOICE": {
      const val = typeof answer === "string" ? answer.trim().toLowerCase() : "";
      const qAny = q as unknown as Record<string, unknown>;
      const blanks = (qAny.blanks as Array<Record<string, unknown>>) || [];
      const rawTarget = String(q.correctAnswer || (blanks && blanks[0]?.correctAnswer) || "").trim().toLowerCase();
      if (!val || !rawTarget) return false;

      // 1. Direct match
      if (val === rawTarget) return true;

      // 2. Option letter prefix match (e.g. target is "b", student selected "b) definitely" or vice-versa)
      const valLetter = val.replace(/[\s\)\.:].*/, "").trim();
      const targetLetter = rawTarget.replace(/[\s\)\.:].*/, "").trim();

      if (valLetter === targetLetter && valLetter.length === 1 && /^[a-d]$/.test(valLetter)) {
        return true;
      }

      // 3. Choice text inclusion (e.g. option is "B) Definitely" and target is "definitely")
      if (val.includes(rawTarget) || rawTarget.includes(val)) return true;

      return false;
    }

    case "FILL_IN_BLANK": {
      if (typeof answer !== "object" || answer === null) return false;
      const ansObj = answer as Record<string, string>;
      const blanks = q.blanks || [];
      if (blanks.length === 0) return false;

      for (const blank of blanks) {
        const val = (ansObj[blank.id] || "").trim().toLowerCase();
        const validOptions = [blank.correctAnswer || "", ...(blank.acceptableAnswers || [])]
          .map((s) => String(s || "").trim().toLowerCase())
          .filter(Boolean);

        if (validOptions.includes(val)) continue;

        // Try time / numeric equivalence matching
        const studentParsed = parseNumericOrTimeValue(val);
        if (studentParsed) {
          let foundTimeMatch = false;
          for (const opt of validOptions) {
            const optParsed = parseNumericOrTimeValue(opt);
            if (optParsed) {
              if (studentParsed.timeInHours !== undefined && optParsed.timeInHours !== undefined && Math.abs(studentParsed.timeInHours - optParsed.timeInHours) <= 0.05) {
                foundTimeMatch = true;
                break;
              }
              if (studentParsed.timeInHours !== undefined && Math.abs(studentParsed.timeInHours - optParsed.numericValue) <= 0.05) {
                foundTimeMatch = true;
                break;
              }
              if (optParsed.timeInHours !== undefined && Math.abs(studentParsed.numericValue - optParsed.timeInHours) <= 0.05) {
                foundTimeMatch = true;
                break;
              }
              if (Math.abs(studentParsed.numericValue - optParsed.numericValue) <= 0.05) {
                foundTimeMatch = true;
                break;
              }
            }
          }
          if (foundTimeMatch) continue;
        }

        return false;
      }
      return true;
    }

    case "PARAGRAPH_ANSWER": {
      const text = typeof answer === "string" ? answer.trim() : "";
      if (!text) return false;
      if (q.minWords) {
        const wordCount = text.split(/\s+/).filter(Boolean).length;
        return wordCount >= q.minWords;
      }
      return text.length >= 5;
    }

    case "MATCHING": {
      if (typeof answer !== "object" || answer === null) return false;
      const ansObj = answer as Record<string, string>;
      const pairs = q.pairs || [];
      if (pairs.length === 0) return false;

      for (const pair of pairs) {
        const selectedRight = (ansObj[pair.id] || "").trim().toLowerCase();
        const expectedRight = String(pair.right || "").trim().toLowerCase();
        if (selectedRight !== expectedRight) {
          return false;
        }
      }
      return true;
    }

    case "ORDERING": {
      if (!Array.isArray(answer)) return false;
      const correctOrder = q.correctOrder || [];
      if (answer.length === 0 || answer.length !== correctOrder.length) return false;
      return answer.every((val, idx) => String(val || "").trim().toLowerCase() === String(correctOrder[idx] || "").trim().toLowerCase());
    }

    case "NUMBER_INPUT": {
      const qAny = q as unknown as Record<string, unknown>;
      const blanks = (qAny.blanks as Array<Record<string, unknown>>) || [];
      const rawTarget = String(q.correctAnswer || (blanks && blanks[0]?.correctAnswer) || "").trim();
      const rawAns = String(answer || "").trim();

      if (!rawAns || !rawTarget) return false;

      // 1. Direct text match after whitespace/case normalization
      const normAns = rawAns.toLowerCase().replace(/\s+/g, " ");
      const normTarget = rawTarget.toLowerCase().replace(/\s+/g, " ");
      if (normAns === normTarget) return true;

      // 2. Smart numeric & time parsing comparison
      const parsedAns = parseNumericOrTimeValue(rawAns);
      const parsedTarget = parseNumericOrTimeValue(rawTarget);

      if (parsedAns && parsedTarget) {
        const tol = q.tolerance || 0.05;

        // Both specified time in hours (e.g. 3.5 hrs vs 3 hr 30 min)
        if (parsedAns.timeInHours !== undefined && parsedTarget.timeInHours !== undefined) {
          if (Math.abs(parsedAns.timeInHours - parsedTarget.timeInHours) <= tol) return true;
        }

        // Both specified time in minutes (e.g. 210 mins vs 3 hr 30 min)
        if (parsedAns.timeInMinutes !== undefined && parsedTarget.timeInMinutes !== undefined) {
          if (Math.abs(parsedAns.timeInMinutes - parsedTarget.timeInMinutes) <= 0.1) return true;
        }

        // Target is "210" (minutes) and student typed "3 hr 30 min" (timeInMinutes = 210)
        if (parsedAns.timeInMinutes !== undefined && Math.abs(parsedAns.timeInMinutes - parsedTarget.numericValue) <= 0.1) {
          return true;
        }

        // Target is "3.5" (hours) and student typed "3 hr 30 min" (timeInHours = 3.5)
        if (parsedAns.timeInHours !== undefined && Math.abs(parsedAns.timeInHours - parsedTarget.numericValue) <= tol) {
          return true;
        }

        // Target is "3.5 hours" (timeInHours = 3.5) and student typed "3.5" (numericValue = 3.5)
        if (parsedTarget.timeInHours !== undefined && Math.abs(parsedAns.numericValue - parsedTarget.timeInHours) <= tol) {
          return true;
        }

        // Direct numeric values comparison
        if (Math.abs(parsedAns.numericValue - parsedTarget.numericValue) <= tol) {
          return true;
        }
      }

      return false;
    }

    case "LONG_TEXT": {
      const text = typeof answer === "string" ? answer.trim() : "";
      if (!text) return false;
      const wordCount = text.split(/\s+/).filter(Boolean).length;
      const minW = q.minWords || 15;
      return wordCount >= minW;
    }

    default:
      return false;
  }
}
