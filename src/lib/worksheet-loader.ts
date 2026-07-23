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
        if (!validOptions.includes(val)) {
          return false;
        }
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
      const numVal = parseFloat(String(answer || "").trim());
      const targetNum = parseFloat(String(q.correctAnswer || 0).trim());
      if (isNaN(numVal) || isNaN(targetNum)) return false;
      const tol = q.tolerance || 0.01;
      return Math.abs(numVal - targetNum) <= tol;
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
