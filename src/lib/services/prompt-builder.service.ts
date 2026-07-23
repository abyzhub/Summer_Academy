import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { ExpandedStudentProfile, formatStudentProfileForPrompt } from "./student-profile.service";
import { getTeachingPhilosophyPromptBlock } from "@/teaching/TeachingPhilosophy";

export interface AssembledPrompt {
  systemPrompt: string;
  userPrompt: string;
}

export interface BuildPromptOptions {
  domainRole: string;
  studentProfile: ExpandedStudentProfile;
  lessonPlan: LessonPlan;
  section: LessonPlanSection;
  generationInstructions: string;
}

/**
 * Central PromptBuilder Service.
 * Constructs ALL prompts sent to the LLM by automatically assembling:
 * - Teaching Philosophy
 * - Curriculum Map
 * - Student Profile
 * - Lesson Plan
 * - Section Plan
 * - Specialized Generation Instructions
 */
export class PromptBuilder {
  public static buildPrompt(options: BuildPromptOptions): AssembledPrompt {
    const { domainRole, studentProfile, lessonPlan, section, generationInstructions } = options;

    const philosophyBlock = getTeachingPhilosophyPromptBlock();
    const profileBlock = formatStudentProfileForPrompt(studentProfile);
    const skillTarget = section.skills[0] || `${section.subject} Skill Application`;

    const systemPrompt = `You are an expert ${domainRole}.
You generate educational content for a ${section.subject} section for a ${studentProfile.grade} student.

${philosophyBlock}

${profileBlock}

======================================================
LESSON PLAN & SECTION CONSTRAINTS:
======================================================
- Worksheet Theme: ${lessonPlan.theme}
- Target Duration: ${lessonPlan.targetDuration}
- Overall Difficulty: ${lessonPlan.overallDifficulty}/10
- Section ID: ${section.id}
- Section Title: ${section.title}
- Subject Domain: ${section.subject}
- Section Target Difficulty: ${section.difficulty}/10 (Calibrated one notch above grade level)
- Estimated Minutes: ${section.estimatedMinutes} mins
- Target Skills: ${section.skills.join("; ")}
- Question Count Requirement: EXACTLY ${section.questionCount} question(s)
- Allowed Question Types: ${JSON.stringify(section.questionTypes)}
- Concepts to Avoid: ${section.constraints.join("; ")}
- Teaching Notes: ${section.teachingNotes.join("; ")}
- Knowledge Goals: ${section.knowledgeGoals.join("; ")}
======================================================

SPECIALIZED GENERATION INSTRUCTIONS:
${generationInstructions}

CRITICAL RULES FOR QUESTION PROMPTS:
1. NEVER include the answer or target solution inside "text" or "template".
2. DO NOT write completed sentences with answers like 'Fill in the blank: The answer is 180' in "text". Keep "text" as an unanswered problem.
3. For FILL_IN_BLANK or NUMBER_INPUT, use "[blank1]" in template where the blank belongs. DO NOT put the answer inside "text" or "template".
4. "pairs" is strictly for MATCHING questions. DO NOT attach "pairs" to writing, reading, math, or grammar questions.

Return a valid JSON object matching this schema:
{
  "sectionId": "${section.id}",
  "title": "${section.title}",
  "subject": "${section.subject}",
  "instructions": "Section instructions for student",
  "passage": ${section.requiresPassage ? '"Non-fiction text here..."' : '""'},
  "questions": [
    {
      "id": "${section.id}_q1",
      "sectionId": "${section.id}",
      "type": "${section.questionTypes[0]}",
      "text": "Question text prompt",
      "template": "Template string with [blank1] if FILL_IN_BLANK",
      "blanks": [{ "id": "blank1", "correctAnswer": "answer", "acceptableAnswers": ["answer"] }],
      "pairs": [{ "id": "pair_1", "left": "Term", "right": "Definition" }],
      "options": ["Choice A", "Choice B", "Choice C", "Choice D"],
      "points": 10
    }
  ],
  "answerKey": { "${section.id}_q1": "answer" },
  "rubric": {},
  "explanation": { "${section.id}_q1": "Step-by-step educational explanation." }
}`;

    const userPrompt = `Grade: ${studentProfile.grade} | Section: ${section.title} | Subject: ${section.subject} | Skill: ${skillTarget} | Theme: ${lessonPlan.theme}
Generate ${section.subject} Section content for ${section.id}.`;

    return { systemPrompt, userPrompt };
  }
}
