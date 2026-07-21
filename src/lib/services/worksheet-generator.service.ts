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

  const systemPrompt = `You are an expert AI Worksheet Generator for primary school students.
Your task is to transform a JSON Lesson Plan into a full interactive multi-section worksheet.

You MUST return a valid JSON object matching this schema:
{
  "title": "string",
  "description": "string",
  "gradeLevel": "${student.grade}",
  "subject": "Mixed",
  "htmlContent": "HTML string previewing the worksheet header and structure",
  "sections": [
    {
      "id": "sec_1",
      "title": "1. Section Title",
      "subject": "Grammar | Maths | Spelling | Vocabulary | Geography | Comprehension | Super Challenge",
      "passage": "Optional passage text for comprehension",
      "questions": [
        {
          "id": "q_1",
          "sectionId": "sec_1",
          "type": "MULTIPLE_CHOICE | FILL_IN_BLANK | PARAGRAPH_ANSWER | MATCHING | ORDERING | NUMBER_INPUT | LONG_TEXT",
          "template": "Yesterday, the child [blank1] across the lake.",
          "blanks": [{ "id": "blank1", "correctAnswer": "swam", "acceptableAnswers": ["swam"], "baseVerb": "swim", "hint": "past tense" }],
          "options": ["Choice A", "Choice B"],
          "points": 10
        }
      ]
    }
  ],
  "answerKey": { "q_1": "Choice A" },
  "rubric": { "q_subjective_1": { "minWords": 15, "requiredConcepts": ["concept1"], "maxPoints": 25 } },
  "explanation": { "q_1": "Detailed step-by-step solution" }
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

Generate a complete multi-section worksheet payload with HTML preview, structured questions, answerKey, rubric for subjective questions, and step-by-step explanations.`;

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

  // Save to AIWorksheet table with status PENDING_APPROVAL
  const createdAIWorksheet = await prisma.aIWorksheet.create({
    data: {
      studentId,
      title: worksheetPayload.title || "AI Generated Adaptive Worksheet",
      description: worksheetPayload.description || lessonPlan.description,
      gradeLevel: student.grade,
      subject: worksheetPayload.subject || "Mixed",
      status: "PENDING_APPROVAL",
      htmlContent: worksheetPayload.htmlContent || `<div class="p-4 bg-card border rounded"><h3>${worksheetPayload.title}</h3></div>`,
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
