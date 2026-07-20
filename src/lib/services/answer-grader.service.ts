import { callOpenAIAndLog } from "@/lib/openai";
import { isQuestionAnswerCorrect } from "@/lib/worksheet-loader";
import { QuestionDefinition } from "@/types/worksheet.types";

export interface QuestionGradeResult {
  questionId: string;
  isCorrect: boolean;
  pointsEarned: number;
  maxPoints: number;
  feedback: string;
  explanation?: string;
  gradedBy: "local" | "openai";
}

export interface HybridGradeSummary {
  totalScore: number;
  totalQuestions: number;
  totalPointsEarned: number;
  maxPossiblePoints: number;
  results: Record<string, QuestionGradeResult>;
}

export async function gradeWorksheetHybrid(options: {
  studentId: string;
  questions: QuestionDefinition[];
  submittedAnswers: Record<string, unknown>;
  rubric: Record<string, { minWords?: number; requiredConcepts?: string[]; maxPoints: number }>;
  answerKey: Record<string, unknown>;
  explanation: Record<string, string>;
}): Promise<HybridGradeSummary> {
  const { studentId, questions, submittedAnswers, rubric, answerKey, explanation } = options;

  let totalScore = 0;
  let totalPointsEarned = 0;
  let maxPossiblePoints = 0;
  const results: Record<string, QuestionGradeResult> = {};

  const subjectiveQuestions: QuestionDefinition[] = [];

  // Phase 1: Local deterministic grading for objective questions
  for (const q of questions) {
    maxPossiblePoints += q.points;
    const isSubjective = q.type === "PARAGRAPH_ANSWER" || q.type === "LONG_TEXT";

    if (isSubjective) {
      subjectiveQuestions.push(q);
    } else {
      const isCorrect = isQuestionAnswerCorrect(q, submittedAnswers[q.id]);
      const pts = isCorrect ? q.points : 0;
      if (isCorrect) {
        totalScore += 1;
        totalPointsEarned += pts;
      }

      results[q.id] = {
        questionId: q.id,
        isCorrect,
        pointsEarned: pts,
        maxPoints: q.points,
        feedback: isCorrect ? "Correct!" : q.explanation || explanation[q.id] || "Review the solution.",
        explanation: explanation[q.id] || q.explanation,
        gradedBy: "local",
      };
    }
  }

  // Phase 2: OpenAI grading for subjective questions using stored Rubric & Answer Key
  if (subjectiveQuestions.length > 0) {
    const systemPrompt = `You are an expert AI Educator grading subjective student responses (paragraphs and essays).
You MUST grade each student response strictly using the provided Rubric and Sample Answer Key.

Return a valid JSON object matching this schema:
{
  "gradedResults": [
    {
      "questionId": "string",
      "isCorrect": boolean,
      "pointsEarned": number,
      "feedback": "Encouraging constructive feedback highlighting what was done well and what was missed"
    }
  ]
}`;

    const userPrompt = `Subjective Questions & Student Answers:
${subjectiveQuestions
  .map((q) => {
    const qRubric = rubric[q.id] || { maxPoints: q.points };
    const sampleAns = answerKey[q.id] || (q as unknown as { sampleAnswer?: string }).sampleAnswer || "";
    const studentResponse = submittedAnswers[q.id] || "[No answer provided]";

    return `Question ID: ${q.id}
Prompt: ${q.text}
Max Points: ${q.points}
Rubric Criteria: ${JSON.stringify(qRubric)}
Sample Correct Answer Key: ${sampleAns}
Student Response: "${studentResponse}"`;
  })
  .join("\n\n")}

Grade each subjective response against the rubric criteria and return the JSON evaluation.`;

    const aiResponseText = await callOpenAIAndLog({
      service: "AnswerGrader",
      studentId,
      systemPrompt,
      userPrompt,
      jsonFormat: true,
    });

    try {
      const parsed = JSON.parse(aiResponseText);
      const gradedResults: Array<{ questionId: string; isCorrect: boolean; pointsEarned: number; feedback: string }> =
        parsed.gradedResults || [];

      gradedResults.forEach((gr) => {
        const q = subjectiveQuestions.find((sq) => sq.id === gr.questionId);
        const maxPts = q?.points || 25;
        const pts = Math.min(maxPts, Math.max(0, gr.pointsEarned));

        if (gr.isCorrect) {
          totalScore += 1;
        }
        totalPointsEarned += pts;

        results[gr.questionId] = {
          questionId: gr.questionId,
          isCorrect: gr.isCorrect,
          pointsEarned: pts,
          maxPoints: maxPts,
          feedback: gr.feedback,
          explanation: explanation[gr.questionId],
          gradedBy: "openai",
        };
      });
    } catch {
      // Fallback local evaluation if OpenAI response parse fails
      subjectiveQuestions.forEach((sq) => {
        const isCorrect = isQuestionAnswerCorrect(sq, submittedAnswers[sq.id]);
        const pts = isCorrect ? sq.points : 0;
        if (isCorrect) totalScore += 1;
        totalPointsEarned += pts;

        results[sq.id] = {
          questionId: sq.id,
          isCorrect,
          pointsEarned: pts,
          maxPoints: sq.points,
          feedback: isCorrect ? "Meets length and keyword standards." : "Response incomplete.",
          explanation: explanation[sq.id],
          gradedBy: "local",
        };
      });
    }
  }

  return {
    totalScore,
    totalQuestions: questions.length,
    totalPointsEarned,
    maxPossiblePoints,
    results,
  };
}
