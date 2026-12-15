import { callOpenAIAndLog } from "@/lib/openai";
import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { normalizeSection } from "@/lib/worksheet-normalizer";
import { GeneratedSectionData } from "../section-ai-generator.service";
import { ExpandedStudentProfile } from "../student-profile.service";
import { PromptBuilder } from "../prompt-builder.service";

/**
 * Specialized AI Generator for Spelling Sections.
 */
export async function generateSpellingSection(
  studentId: string,
  studentProfile: ExpandedStudentProfile,
  plan: LessonPlan,
  sec: LessonPlanSection
): Promise<GeneratedSectionData> {
  const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt({
    domainRole: "Primary School Spelling & Phonetics Specialist",
    studentProfile,
    lessonPlan: plan,
    section: sec,
    generationInstructions: `1. SPELLING PATTERNS: Focus on grade-appropriate spelling patterns, sight words, and phonetic accuracy in context.
2. QUESTION COUNT: Generate EXACTLY ${sec.questionCount} question(s).
3. FILL IN BLANK TEMPLATES: Use "[blank1]" in "template" for sentence context.`,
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
    curriculumTarget: sec.skills[0] || "Spelling Patterns",
  });

  const rawSection = JSON.parse(responseText);
  const normalizedSec = normalizeSection({
    id: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: rawSection.instructions || "Spell each target word correctly in the context sentence.",
    questions: Array.isArray(rawSection.questions) ? rawSection.questions : [],
  }, rawSection.answerKey || {});

  return {
    sectionId: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: normalizedSec.instructions || "Spell each target word correctly in the context sentence.",
    isChallenge: sec.isChallenge,
    isSuperChallenge: sec.isSuperChallenge,
    questions: normalizedSec.questions || [],
    answerKey: rawSection.answerKey || {},
    rubric: rawSection.rubric || {},
    explanation: rawSection.explanation || {},
  };
}
