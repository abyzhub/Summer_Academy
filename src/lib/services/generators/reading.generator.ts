import { callOpenAIAndLog } from "@/lib/openai";
import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { normalizeSection } from "@/lib/worksheet-normalizer";
import { GeneratedSectionData } from "../section-ai-generator.service";
import { ExpandedStudentProfile } from "../student-profile.service";
import { PromptBuilder } from "../prompt-builder.service";

/**
 * Specialized AI Generator for Reading & Comprehension Sections.
 */
export async function generateReadingSection(
  studentId: string,
  studentProfile: ExpandedStudentProfile,
  plan: LessonPlan,
  sec: LessonPlanSection
): Promise<GeneratedSectionData> {
  const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt({
    domainRole: "Primary School Reading & Literacy Specialist",
    studentProfile,
    lessonPlan: plan,
    section: sec,
    generationInstructions: `1. NON-FICTION PASSAGE MANDATE: You MUST generate an engaging, educational non-fiction article or story (at least 150 words) set in theme "${plan.theme}" into the "passage" field.
2. QUESTION COUNT: Generate EXACTLY ${sec.questionCount} question(s) based on the passage.
3. ALLOWED QUESTION TYPES: ${JSON.stringify(sec.questionTypes)}.
4. PROMPTS: Focus questions on textual inference, main idea summarization, and detail recall.`,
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
    curriculumTarget: sec.skills[0] || "Reading Comprehension",
  });

  const rawSection = JSON.parse(responseText);
  const normalizedSec = normalizeSection({
    id: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: rawSection.instructions || "Read the non-fiction article carefully and answer the comprehension questions below.",
    passage: rawSection.passage,
    questions: Array.isArray(rawSection.questions) ? rawSection.questions : [],
  }, rawSection.answerKey || {});

  return {
    sectionId: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: normalizedSec.instructions || "Read the non-fiction article carefully and answer the comprehension questions below.",
    passage: normalizedSec.passage,
    isChallenge: sec.isChallenge,
    isSuperChallenge: sec.isSuperChallenge,
    questions: normalizedSec.questions || [],
    answerKey: rawSection.answerKey || {},
    rubric: rawSection.rubric || {},
    explanation: rawSection.explanation || {},
  };
}
