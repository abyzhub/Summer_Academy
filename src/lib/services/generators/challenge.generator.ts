import { callOpenAIAndLog } from "@/lib/openai";
import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { normalizeSection } from "@/lib/worksheet-normalizer";
import { GeneratedSectionData } from "../section-ai-generator.service";
import { ExpandedStudentProfile } from "../student-profile.service";
import { PromptBuilder } from "../prompt-builder.service";

/**
 * Specialized AI Generator for Super Challenge & Stretch Sections.
 */
export async function generateChallengeSection(
  studentId: string,
  studentProfile: ExpandedStudentProfile,
  plan: LessonPlan,
  sec: LessonPlanSection
): Promise<GeneratedSectionData> {
  const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt({
    domainRole: "Master Academic Challenge & Olympiad Coach",
    studentProfile,
    lessonPlan: plan,
    section: sec,
    generationInstructions: `1. STRETCH CHALLENGE: High difficulty (${sec.difficulty}/10). Test critical thinking, multi-step synthesis, and creative application.
2. QUESTION COUNT: Generate EXACTLY ${sec.questionCount} question(s).`,
  });

  const responseText = await callOpenAIAndLog({
    service: "WorksheetGenerator",
    studentId,
    systemPrompt,
    userPrompt,
    jsonFormat: true,
    sectionId: sec.id,
    mockSection: sec,
    targetDifficulty: sec.difficulty,
    curriculumTarget: sec.skills[0] || "Super Challenge Critical Thinking",
  });

  const rawSection = JSON.parse(responseText);
  const normalizedSec = normalizeSection({
    id: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: rawSection.instructions || "Master the Super Challenge by applying critical thinking and multi-step reasoning.",
    questions: Array.isArray(rawSection.questions) ? rawSection.questions : [],
  }, rawSection.answerKey || {});

  return {
    sectionId: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: normalizedSec.instructions || "Master the Super Challenge by applying critical thinking and multi-step reasoning.",
    isChallenge: true,
    isSuperChallenge: true,
    questions: normalizedSec.questions || [],
    answerKey: rawSection.answerKey || {},
    rubric: rawSection.rubric || {},
    explanation: rawSection.explanation || {},
  };
}
