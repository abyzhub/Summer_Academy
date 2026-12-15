import { callOpenAIAndLog } from "@/lib/openai";
import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { normalizeSection } from "@/lib/worksheet-normalizer";
import { GeneratedSectionData } from "../section-ai-generator.service";
import { ExpandedStudentProfile } from "../student-profile.service";
import { PromptBuilder } from "../prompt-builder.service";

/**
 * Specialized AI Generator for Creative Writing Sections.
 */
export async function generateWritingSection(
  studentId: string,
  studentProfile: ExpandedStudentProfile,
  plan: LessonPlan,
  sec: LessonPlanSection
): Promise<GeneratedSectionData> {
  const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt({
    domainRole: "Primary School Creative Writing Instructor",
    studentProfile,
    lessonPlan: plan,
    section: sec,
    generationInstructions: `1. CREATIVE PROMPT MANDATE: Provide a rich, imaginative writing prompt set in theme "${plan.theme}" encouraging descriptive adjectives and story structure.
2. RUBRIC MANDATE: Provide a structured evaluation rubric specifying minWords (e.g. 20) and requiredConcepts.`,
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
    curriculumTarget: sec.skills[0] || "Creative Writing",
  });

  const rawSection = JSON.parse(responseText);
  const normalizedSec = normalizeSection({
    id: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: rawSection.instructions || "Write a creative story or detailed paragraph following the prompt below.",
    questions: Array.isArray(rawSection.questions) ? rawSection.questions : [],
  }, rawSection.answerKey || {});

  return {
    sectionId: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: normalizedSec.instructions || "Write a creative story or detailed paragraph following the prompt below.",
    isChallenge: sec.isChallenge,
    isSuperChallenge: sec.isSuperChallenge,
    questions: normalizedSec.questions || [],
    answerKey: rawSection.answerKey || {},
    rubric: rawSection.rubric || {},
    explanation: rawSection.explanation || {},
  };
}
