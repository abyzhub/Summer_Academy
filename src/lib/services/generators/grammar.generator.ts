import { callOpenAIAndLog } from "@/lib/openai";
import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { normalizeSection } from "@/lib/worksheet-normalizer";
import { GeneratedSectionData } from "../section-ai-generator.service";
import { ExpandedStudentProfile } from "../student-profile.service";
import { PromptBuilder } from "../prompt-builder.service";

/**
 * Specialized AI Generator for Grammar Sections.
 */
export async function generateGrammarSection(
  studentId: string,
  studentProfile: ExpandedStudentProfile,
  plan: LessonPlan,
  sec: LessonPlanSection
): Promise<GeneratedSectionData> {
  const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt({
    domainRole: "Primary School English Grammar Specialist",
    studentProfile,
    lessonPlan: plan,
    section: sec,
    generationInstructions: `1. REASONING & EDITING FOCUS: Focus questions on sentence editing, rewriting, punctuation, and structural reasoning rather than rote rules.
2. QUESTION COUNT: Generate EXACTLY ${sec.questionCount} question(s).
3. FILL IN BLANK TEMPLATES: Use "[blank1]" in "template" for FILL_IN_BLANK questions. Do NOT use literal underscores "____" or parenthetical answers in template.`,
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
    curriculumTarget: sec.skills[0] || "Grammar & Syntax",
  });

  const rawSection = JSON.parse(responseText);
  const normalizedSec = normalizeSection({
    id: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: rawSection.instructions || "Complete the sentences by filling in the blanks or selecting the correct grammar choice.",
    questions: Array.isArray(rawSection.questions) ? rawSection.questions : [],
  }, rawSection.answerKey || {});

  return {
    sectionId: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: normalizedSec.instructions || "Complete the sentences by filling in the blanks or selecting the correct grammar choice.",
    isChallenge: sec.isChallenge,
    isSuperChallenge: sec.isSuperChallenge,
    questions: normalizedSec.questions || [],
    answerKey: rawSection.answerKey || {},
    rubric: rawSection.rubric || {},
    explanation: rawSection.explanation || {},
  };
}
