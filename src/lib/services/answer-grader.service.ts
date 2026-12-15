import { callOpenAIAndLog, openai } from "@/lib/openai";
import { QuestionDefinition } from "@/types/worksheet.types";

export interface SubjectiveGradeResult {
  isCorrect: boolean;
  pointsEarned: number;
  feedback: string;
}

export function isSubjectiveQuestion(q: QuestionDefinition): boolean {
  return q.type === "PARAGRAPH_ANSWER" || q.type === "LONG_TEXT";
}

/**
 * Grades subjective (paragraph / long text) answers with OpenAI against the rubric and sample answers.
 * Returns results only for questions the AI graded successfully; callers keep their local
 * (word-count based) result for anything missing, including when no API key is configured.
 */
export async function gradeSubjectiveAnswersWithAI(options: {
  studentId: string;
  questions: QuestionDefinition[];
  submittedAnswers: Record<string, unknown>;
  rubric?: Record<string, unknown>;
  answerKey?: Record<string, unknown>;
}): Promise<Record<string, SubjectiveGradeResult>> {
  const { studentId, submittedAnswers, rubric = {}, answerKey = {} } = options;

  // Unanswered questions need no AI call: they are simply wrong
  const questions = options.questions.filter((q) => {
    const ans = submittedAnswers[q.id];
    return isSubjectiveQuestion(q) && typeof ans === "string" && ans.trim().length > 0;
  });
  if (!openai || questions.length === 0) return {};

  const systemPrompt = `You are a kind, fair primary school teacher grading short written answers.
Grade each response using its rubric and sample answer. Be encouraging, but award points only for real effort that addresses the prompt.

Return a valid JSON object matching this schema:
{
  "gradedResults": [
    { "questionId": "string", "isCorrect": boolean, "pointsEarned": number, "feedback": "1-2 encouraging sentences" }
  ]
}`;

  const userPrompt = questions
    .map((q) => {
      const sampleAns = answerKey[q.id] ?? (q as unknown as { sampleAnswer?: string }).sampleAnswer ?? "";
      return `Question ID: ${q.id}
Prompt: ${q.text}
Max Points: ${q.points}
Rubric Criteria: ${JSON.stringify(rubric[q.id] ?? { minWords: (q as { minWords?: number }).minWords })}
Sample Answer: ${sampleAns}
Student Response: ${JSON.stringify(submittedAnswers[q.id])}`;
    })
    .join("\n\n");

  try {
    const aiResponseText = await callOpenAIAndLog({
      service: "AnswerGrader",
      studentId,
      systemPrompt,
      userPrompt,
      jsonFormat: true,
    });

    const parsed = JSON.parse(aiResponseText);
    const gradedResults: unknown[] = Array.isArray(parsed?.gradedResults) ? parsed.gradedResults : [];
    const results: Record<string, SubjectiveGradeResult> = {};

    for (const raw of gradedResults) {
      const gr = raw as { questionId?: unknown; isCorrect?: unknown; pointsEarned?: unknown; feedback?: unknown };
      const q = questions.find((sq) => sq.id === gr.questionId);
      // Ignore unknown or duplicate ids so the AI can't add points for questions that don't exist
      if (!q || results[q.id]) continue;

      const pts = Number(gr.pointsEarned);
      const isCorrect = gr.isCorrect === true;
      results[q.id] = {
        isCorrect,
        pointsEarned: Number.isFinite(pts) ? Math.min(q.points, Math.max(0, Math.round(pts))) : isCorrect ? q.points : 0,
        feedback: typeof gr.feedback === "string" && gr.feedback ? gr.feedback : isCorrect ? "Well done!" : "Have another go.",
      };
    }

    return results;
  } catch (err) {
    console.error("AI subjective grading failed; using local grading instead.", err);
    return {};
  }
}
