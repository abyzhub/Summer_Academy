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
      return val === q.correctAnswer.trim().toLowerCase();
    }

    case "FILL_IN_BLANK": {
      if (typeof answer !== "object" || answer === null) return false;
      const ansObj = answer as Record<string, string>;
      for (const blank of q.blanks) {
        const val = (ansObj[blank.id] || "").trim().toLowerCase();
        const validOptions = [blank.correctAnswer, ...(blank.acceptableAnswers || [])].map((s) => s.trim().toLowerCase());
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
      for (const pair of q.pairs) {
        const selectedRight = (ansObj[pair.id] || "").trim().toLowerCase();
        if (selectedRight !== pair.right.trim().toLowerCase()) {
          return false;
        }
      }
      return true;
    }

    case "ORDERING": {
      if (!Array.isArray(answer)) return false;
      if (answer.length !== q.correctOrder.length) return false;
      return answer.every((val, idx) => String(val).trim().toLowerCase() === q.correctOrder[idx].trim().toLowerCase());
    }

    case "NUMBER_INPUT": {
      const numVal = parseFloat(String(answer).trim());
      const targetNum = parseFloat(String(q.correctAnswer).trim());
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
