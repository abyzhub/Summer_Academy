import { callOpenAIAndLog } from "@/lib/openai";
import { JSONLessonPlan } from "./lesson-planner.service";
import { prisma } from "@/lib/prisma";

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
    passage?: string;
    isChallenge?: boolean;
    isSuperChallenge?: boolean;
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

export async function generateAIWorksheetFromLessonPlan(
  studentId: string,
  lessonPlan: JSONLessonPlan
): Promise<{ aiWorksheetId: string; worksheet: AIWorksheetPayload }> {
  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) throw new Error("Student not found");

  const systemPrompt = `You are a master primary school educator and curriculum developer specializing in grade-level rigor, adaptive learning, and high-quality academic assessments for ${student.grade} students.

Your task is to transform a JSON Lesson Plan into a comprehensive, multi-section interactive worksheet.

PEDAGOGICAL & QUALITY MANDATES:
1. 30-45 MINUTE ENGAGEMENT DURATION: The entire worksheet MUST be designed for a rich 30 to 45 minute focused learning engagement for the student. It should provide sufficient academic depth, thoughtful passages, vocabulary matching, problem solving, and creative writing to keep the child actively engaged for 30-45 minutes.
2. HIGH QUESTION VOLUME & VARIETY: Generate 4 to 6 distinct academic sections. Each section MUST contain 2 to 4 high-quality questions (totaling 12 to 18 interactive questions per worksheet).
3. COVER ALL FOCUS DOMAINS: Create dedicated sections for each focus domain in the lesson plan (e.g. Grammar, Vocabulary, Maths / Problem Solving, Reading Comprehension, Spelling, and a Super Challenge section).
4. GRADE-LEVEL RIGOR (${student.grade}): Ensure questions are challenging, engaging, and appropriate for ${student.grade} learners:
   - READING COMPREHENSION MANDATE: Whenever subject is "Comprehension" or "Reading", you MUST provide a full, engaging 2-3 paragraph reading passage (at least 150 words story/article) in the "passage" field. Do NOT leave "passage" empty or put instructions in "passage". Put directives (e.g. "Read the story and answer the questions.") in "instructions".
   - MATCHING: Provide at least 4 to 5 term-definition pairs in the "pairs" array.
   - FILL IN THE BLANK: Provide rich context sentences with "[blank1]" tags in "template".
   - QUESTION PROMPTS (NON-FILL-IN-BLANK): For LONG_TEXT, PARAGRAPH_ANSWER, MULTIPLE_CHOICE, NUMBER_INPUT, MATCHING, and ORDERING, "text" MUST be a complete, fully resolved question prompt (e.g. "Write a definition and a sentence for the word 'meticulous'."). Do NOT output "[blank1]" tags in "text" or "template" for non-FILL_IN_BLANK question types!
   - MATHS / NUMERIC: Include real-world word problems and multi-step math tasks.
   - CREATIVE / SUBJECTIVE WRITING: Provide structured writing prompts with minWords and concept criteria.
5. STRICT SCHEMAS & FORMATTING:
   - Every question MUST have a clear, non-empty "text" property describing the task.
   - For FILL_IN_BLANK questions, "template" MUST contain "[blank1]" tags (e.g. "The [blank1] of the new word is challenging."). Do NOT use literal underscores "____" or put answers in parentheses in template.
   - For MATCHING questions, provide pairs as: "pairs": [{"id": "p_1", "left": "Eloquent", "right": "Fluent or persuasive in speaking or writing."}].
   - Use "instructions" for section instructions (e.g. "Match each word to its definition."). Use "passage" ONLY for full reading comprehension stories or articles.

Return a valid JSON object matching this schema:
{
  "title": "string",
  "description": "string",
  "gradeLevel": "${student.grade}",
  "subject": "Mixed",
  "sections": [
    {
      "id": "sec_1",
      "title": "1. Section Title",
      "subject": "Grammar | Maths | Spelling | Vocabulary | Geography | Comprehension | Super Challenge",
      "instructions": "Section instructions for the student",
      "passage": "Full 150+ word reading story or article (REQUIRED for Comprehension tasks)",
      "isChallenge": false,
      "isSuperChallenge": false,
      "questions": [
        {
          "id": "q_1",
          "sectionId": "sec_1",
          "type": "MULTIPLE_CHOICE | FILL_IN_BLANK | PARAGRAPH_ANSWER | MATCHING | ORDERING | NUMBER_INPUT | LONG_TEXT",
          "text": "Question prompt text",
          "template": "Context sentence with [blank1] (ONLY for FILL_IN_BLANK questions)",
          "blanks": [{ "id": "blank1", "correctAnswer": "word", "acceptableAnswers": ["word"], "baseVerb": "base", "hint": "hint" }],
          "pairs": [{ "id": "pair_1", "left": "Term", "right": "Definition" }],
          "options": ["Choice A", "Choice B", "Choice C", "Choice D"],
          "items": ["Item 1", "Item 2"],
          "correctOrder": ["Item 1", "Item 2"],
          "points": 10
        }
      ]
    }
  ],
  "answerKey": { "q_1": "answer" },
  "rubric": { "q_subjective": { "minWords": 15, "requiredConcepts": ["concept1"], "maxPoints": 25 } },
  "explanation": { "q_1": "Detailed step-by-step solution and reasoning" }
}`;

  const userPrompt = `Student Name: ${student.name}
Grade Level: ${student.grade}

Target Lesson Plan:
Title: ${lessonPlan.title}
Description: ${lessonPlan.description}
Focus Domains: ${lessonPlan.focusDomains.join(", ")}
Recommended Difficulty: ${lessonPlan.recommendedDifficulty}
Learning Objectives: ${lessonPlan.learningObjectives.join("; ")}
Planned Activities: ${lessonPlan.plannedActivities.join("; ")}

Target Work Duration: 30-45 minutes of active student engagement.
Generate a complete, high-rigor multi-section worksheet payload with 4-6 sections, 12-18 total questions, answerKey, rubric for subjective questions, and step-by-step explanations designed for a full 30-45 minute assignment.`;

  // Call OpenAI API & log prompt and response
  const responseText = await callOpenAIAndLog({
    service: "WorksheetGenerator",
    studentId,
    systemPrompt,
    userPrompt,
    jsonFormat: true,
  });

  let worksheetPayload: AIWorksheetPayload;
  try {
    worksheetPayload = JSON.parse(responseText);
  } catch {
    throw new Error("Failed to parse AI Worksheet payload from OpenAI response");
  }

  // Pre-save validation & automated repair pipeline
  worksheetPayload = sanitizeAIWorksheetPayload(worksheetPayload);

  function buildRichHTMLPreview(payload: AIWorksheetPayload): string {
    let html = `<div class="p-5 rounded-2xl border border-primary/20 bg-card space-y-5">`;
    html += `<h2 class="text-xl font-title font-extrabold text-primary">${payload.title || "AI Quest"}</h2>`;
    if (payload.description) {
      html += `<p class="text-xs text-muted-foreground">${payload.description}</p>`;
    }

    if (payload.sections && Array.isArray(payload.sections)) {
      payload.sections.forEach((sec) => {
        html += `<div class="p-4 rounded-xl border border-border bg-secondary/20 space-y-3 mt-3">`;
        html += `<div class="flex items-center gap-2"><span class="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded">${sec.subject || "General"}</span><h3 class="text-sm font-extrabold text-foreground">${sec.title}</h3></div>`;
        if (sec.passage) {
          html += `<blockquote class="p-3 bg-primary/5 border-l-2 border-primary text-xs italic">&quot;${sec.passage}&quot;</blockquote>`;
        }
        if (sec.questions && Array.isArray(sec.questions)) {
          sec.questions.forEach((q, qIdx) => {
            html += `<div class="p-3 rounded-lg bg-card border border-border text-xs space-y-1 mt-2">`;
            html += `<div class="font-bold text-foreground">Q${qIdx + 1}. ${q.text || q.template || "Question"} <span class="text-amber-500 font-extrabold">(${q.points || 10} pts)</span></div>`;
            if (q.type === "MULTIPLE_CHOICE" && q.options) {
              html += `<ul class="list-disc list-inside text-muted-foreground font-medium pl-2 mt-1">`;
              q.options.forEach((opt) => {
                html += `<li>${opt}</li>`;
              });
              html += `</ul>`;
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

  const generatedHtml = buildRichHTMLPreview(worksheetPayload);

  // Save to AIWorksheet table with status PENDING_APPROVAL
  const createdAIWorksheet = await prisma.aIWorksheet.create({
    data: {
      studentId,
      title: worksheetPayload.title || "AI Generated Adaptive Worksheet",
      description: worksheetPayload.description || lessonPlan.description,
      gradeLevel: student.grade,
      subject: worksheetPayload.subject || "Mixed",
      status: "PENDING_APPROVAL",
      htmlContent: generatedHtml,
      jsonDefinition: JSON.stringify(worksheetPayload),
      answerKey: JSON.stringify(worksheetPayload.answerKey || {}),
      rubric: JSON.stringify(worksheetPayload.rubric || {}),
      explanation: JSON.stringify(worksheetPayload.explanation || {}),
    },
  });

  return {
    aiWorksheetId: createdAIWorksheet.id,
    worksheet: worksheetPayload,
  };
}

import { isInstructionText, normalizeQuestionText, resolveTemplateBlanks } from "@/lib/worksheet-normalizer";

export function sanitizeAIWorksheetPayload(payload: AIWorksheetPayload): AIWorksheetPayload {
  if (!payload || !Array.isArray(payload.sections)) return payload;

  payload.sections = payload.sections.map((sec) => {
    let passage = sec.passage;
    let instructions = (sec as unknown as { instructions?: string }).instructions;
    const subject = (sec.subject || "").toLowerCase();
    const title = (sec.title || "").toLowerCase();

    const isReadingSection =
      subject.includes("comprehension") ||
      subject.includes("reading") ||
      title.includes("comprehension") ||
      title.includes("reading");

    if (passage && isInstructionText(passage)) {
      if (!instructions) instructions = passage;
      passage = undefined;
    }

    if (isReadingSection && (!passage || passage.trim().length < 50)) {
      passage =
        "Maya stood at the edge of the school science fair hall, holding her handmade solar-powered glider. " +
        "Her heart raced as the judges walked toward her booth. She had worked on the lightweight wing design for three weeks, " +
        "testing it repeatedly in her back garden until the balance was perfect. Although her classmates had built flashier displays with bright neon lights, " +
        "Maya focused entirely on clean engineering and efficient energy transfer. When Mr. Vance, the lead judge, asked her to explain how the solar cells powered the micro-motor, " +
        "Maya took a deep breath, smiled, and began to explain with confident precision.";
    }

    const questions = (sec.questions || []).map((q) => {
      let qText = q.text || (q as unknown as { questionText?: string; prompt?: string }).questionText || (q as unknown as { prompt?: string }).prompt;

      if (!qText || typeof qText !== "string" || qText.trim().length === 0) {
        qText = normalizeQuestionText(q);
      } else if (q.type !== "FILL_IN_BLANK" && /\[blank\d*\]/i.test(qText)) {
        qText = resolveTemplateBlanks(qText, q);
      }

      return {
        ...q,
        text: qText,
      };
    });

    return {
      ...sec,
      instructions: instructions || (isReadingSection ? "Read the passage below carefully and answer the questions." : undefined),
      passage,
      questions,
    };
  });

  return payload;
}

