import { prisma } from "@/lib/prisma";
import { LessonPlan } from "@/types/pipeline.types";
import { buildSectionSpecs } from "./section-planner.service";
import { generateSectionContent, GeneratedSectionData } from "./section-ai-generator.service";
import { generateDeterministicLessonPlan } from "./lesson-planner.service";
import { getExpandedStudentProfile } from "./student-profile.service";

export interface AIWorksheetPayload {
  title: string;
  description: string;
  gradeLevel: string;
  subject: string;
  htmlContent: string;
  sections: Array<{
    id: string;
    title: string;
    subject: string;
    instructions?: string;
    passage?: string;
    isChallenge?: boolean;
    isSuperChallenge?: boolean;
    curriculumSkillId?: string;
    questions: Array<{
      id: string;
      sectionId: string;
      type: "MULTIPLE_CHOICE" | "FILL_IN_BLANK" | "PARAGRAPH_ANSWER" | "MATCHING" | "ORDERING" | "NUMBER_INPUT" | "LONG_TEXT";
      text: string;
      options?: string[];
      template?: string;
      blanks?: Array<{ id: string; correctAnswer: string; acceptableAnswers?: string[] }>;
      pairs?: Array<{ id: string; left: string; right: string }>;
      items?: string[];
      correctOrder?: string[];
      minWords?: number;
      placeholder?: string;
      promptGuidance?: string[];
      points: number;
      supportHint?: string;
    }>;
  }>;
  answerKey: Record<string, unknown>;
  rubric: Record<string, { minWords?: number; requiredConcepts?: string[]; maxPoints: number }>;
  explanation: Record<string, string>;
}

/**
 * Pipeline Step 5: Worksheet Assembler & Persistence.
 * Takes LessonPlan, iterates over sections, generates bounded section content, and assembles final payload.
 */
export async function generateAIWorksheetFromDeterministicPlan(
  studentId: string,
  plan: LessonPlan
): Promise<{ aiWorksheetId: string; worksheet: AIWorksheetPayload }> {
  const studentProfile = await getExpandedStudentProfile(studentId);

  const sectionSpecs = buildSectionSpecs(plan);

  const generatedSections: GeneratedSectionData[] = [];
  let mergedAnswerKey: Record<string, unknown> = {};
  let mergedRubric: Record<string, Record<string, unknown>> = {};
  let mergedExplanation: Record<string, string> = {};

  const failedSections: string[] = [];

  // Generate content for each section bounded strictly by its LessonPlanSection
  for (const sec of sectionSpecs) {
    let rawData: GeneratedSectionData;
    try {
      rawData = await generateSectionContent(studentId, studentProfile, plan, sec);
    } catch (err) {
      console.error(`Skipping section ${sec.id}:`, err);
      failedSections.push(sec.title);
      continue;
    }

    const secData = scopeSectionQuestionIds(rawData);
    generatedSections.push(secData);
    mergedAnswerKey = { ...mergedAnswerKey, ...secData.answerKey };
    mergedRubric = { ...mergedRubric, ...secData.rubric };
    mergedExplanation = { ...mergedExplanation, ...secData.explanation };
  }

  if (generatedSections.length === 0) {
    throw new Error("AI generation failed for every section. Please try again.");
  }

  const payload: AIWorksheetPayload = {
    title: `${plan.theme}: ${studentProfile.grade} Quest`,
    description:
      `Target: ${plan.targetDuration}. Overall Difficulty: ${plan.overallDifficulty}/10. ${generatedSections.length} adaptive sections.` +
      (failedSections.length > 0 ? ` (Skipped after failed generation: ${failedSections.join(", ")}.)` : ""),
    gradeLevel: studentProfile.grade,
    subject: "Mixed",
    htmlContent: "",
    sections: generatedSections.map((sec) => ({
      id: sec.sectionId,
      title: sec.title,
      subject: sec.subject,
      instructions: sec.instructions,
      passage: sec.passage,
      isChallenge: sec.isChallenge,
      isSuperChallenge: sec.isSuperChallenge,
      curriculumSkillId: sec.curriculumSkillId,
      questions: sec.questions as unknown as AIWorksheetPayload["sections"][0]["questions"],
    })),
    answerKey: mergedAnswerKey,
    rubric: mergedRubric as unknown as AIWorksheetPayload["rubric"],
    explanation: mergedExplanation,
  };

  payload.htmlContent = buildRichHTMLPreview(payload, plan);

  // Save to AIWorksheet table with status PENDING_APPROVAL
  const createdAIWorksheet = await prisma.aIWorksheet.create({
    data: {
      studentId,
      title: payload.title,
      description: payload.description,
      gradeLevel: studentProfile.grade,
      subject: payload.subject,
      status: "PENDING_APPROVAL",
      htmlContent: payload.htmlContent,
      jsonDefinition: JSON.stringify(payload),
      answerKey: JSON.stringify(payload.answerKey),
      rubric: JSON.stringify(payload.rubric),
      explanation: JSON.stringify(payload.explanation),
    },
  });

  return {
    aiWorksheetId: createdAIWorksheet.id,
    worksheet: payload,
  };
}

/**
 * Backward compatible entry point for generating AI worksheet.
 * Uses 100% deterministic lesson planner under the hood.
 */
export async function generateAIWorksheetFromLessonPlan(
  studentId: string
): Promise<{ aiWorksheetId: string; worksheet: AIWorksheetPayload }> {
  const deterministicPlan = await generateDeterministicLessonPlan(studentId);
  return generateAIWorksheetFromDeterministicPlan(studentId, deterministicPlan);
}

/**
 * Makes question ids unique across the whole worksheet (the AI often reuses "q1" in every section)
 * and remaps the section's answer key, rubric and explanation to the new ids.
 */
function scopeSectionQuestionIds(sec: GeneratedSectionData): GeneratedSectionData {
  const idMap: Record<string, string> = {};
  const questions = sec.questions.map((q, idx) => {
    const originalId = q.id ? String(q.id) : `q${idx + 1}`;
    const scopedId = originalId.startsWith(`${sec.sectionId}_`) ? originalId : `${sec.sectionId}_${originalId}`;
    idMap[originalId] = scopedId;
    return { ...q, id: scopedId, sectionId: sec.sectionId };
  });

  const remap = <T,>(record: Record<string, T> | undefined): Record<string, T> => {
    const out: Record<string, T> = {};
    Object.entries(record || {}).forEach(([key, val]) => {
      out[idMap[key] || key] = val;
    });
    return out;
  };

  return {
    ...sec,
    questions,
    answerKey: remap(sec.answerKey),
    rubric: remap(sec.rubric),
    explanation: remap(sec.explanation),
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildRichHTMLPreview(payload: AIWorksheetPayload, plan: LessonPlan): string {
  let html = `<div class="p-5 rounded-2xl border border-primary/20 bg-card space-y-5">`;
  html += `<div class="flex items-center justify-between"><h2 class="text-xl font-title font-extrabold text-primary">${escapeHtml(payload.title)}</h2><span class="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-black border border-primary/20">Target: ${escapeHtml(plan.targetDuration)}</span></div>`;
  html += `<p class="text-xs text-muted-foreground">${escapeHtml(payload.description)}</p>`;
  html += `<div class="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs font-bold text-amber-600 dark:text-amber-400">💡 Overall Difficulty: ${escapeHtml(plan.overallDifficulty)}/10</div>`;

  if (payload.sections && Array.isArray(payload.sections)) {
    payload.sections.forEach((sec) => {
      html += `<div class="p-4 rounded-xl border border-border bg-secondary/20 space-y-3 mt-3">`;
      html += `<div class="flex items-center gap-2"><span class="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded">${escapeHtml(sec.subject || "General")}</span><h3 class="text-sm font-extrabold text-foreground">${escapeHtml(sec.title)}</h3></div>`;
      if (sec.instructions) {
        html += `<p class="text-xs italic text-muted-foreground font-semibold bg-secondary/50 p-2 rounded">Instructions: ${escapeHtml(sec.instructions)}</p>`;
      }
      if (sec.passage) {
        html += `<blockquote class="p-3 bg-primary/5 border-l-2 border-primary text-xs italic">&quot;${escapeHtml(sec.passage)}&quot;</blockquote>`;
      }
      if (sec.questions && Array.isArray(sec.questions)) {
        sec.questions.forEach((q, qIdx) => {
          html += `<div class="p-3 rounded-lg bg-card border border-border text-xs space-y-1 mt-2">`;
          html += `<div class="font-bold text-foreground">Q${qIdx + 1}. ${escapeHtml(q.text || q.template || "Question")} <span class="text-amber-500 font-extrabold">(${escapeHtml(q.points || 10)} pts)</span></div>`;
          if (q.type === "MULTIPLE_CHOICE" && q.options) {
            html += `<ul class="list-disc list-inside text-muted-foreground font-medium pl-2 mt-1">`;
            q.options.forEach((opt) => {
              html += `<li>${escapeHtml(opt)}</li>`;
            });
            html += `</ul>`;
          }
          if (q.type === "MATCHING" && q.pairs) {
            html += `<div class="text-[11px] font-mono text-muted-foreground pl-2 mt-1 font-semibold">${q.pairs.map((p) => `${escapeHtml(p.left)} ➔ ${escapeHtml(p.right)}`).join("; ")}</div>`;
          }
          html += `</div>`;
        });
      }
      html += `</div>`;
    });
  }

  html += `</div>`;
  return html;
}
