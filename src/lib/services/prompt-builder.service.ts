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
5. For MULTIPLE_CHOICE, "correctAnswer" MUST be the exact text of one of the "options" (never a letter like "B").
6. For NUMBER_INPUT, "correctAnswer" MUST be a plain number (e.g. 42 or 3.5).
7. For ORDERING, list "items" and give "correctOrder" containing the same items in the correct sequence.
8. Every question needs a unique "id" and a numeric "points" value.
9. SELF-CONTAINED QUESTIONS: The student sees ONLY the question text, options/template and (for reading) the passage. If a question is about a sentence or word, put that sentence/word in quotes inside "text". Never refer to underlined, bold or highlighted text. Never say "the passage"/"the story" unless this section has a passage.
10. FILL_IN_BLANK CLUES: Every blank MUST have a "hint" telling the student exactly what kind of word to write, e.g. "past tense of 'swim'", "plural of 'child'", "adjective meaning 'very big'", "a word meaning 'necessary' (starts with 'ess')". The hint must not be the answer itself.
11. MATHS ACCURACY: For every NUMBER_INPUT question (and every multiple-choice question with a numeric answer) give "solutionExpression": a plain arithmetic expression using the numbers in the problem (only digits, + - * / and brackets) that evaluates exactly to "correctAnswer". Work the problem out step by step BEFORE writing correctAnswer, and make the "explanation" show the same steps. Answers will be checked automatically.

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
      "blanks": [{ "id": "blank1", "correctAnswer": "swam", "acceptableAnswers": ["swam"], "hint": "past tense of 'swim'" }],
      "pairs": [{ "id": "pair_1", "left": "Term", "right": "Definition" }],
      "options": ["First option", "Second option", "Third option", "Fourth option"],
      "correctAnswer": "Second option (MULTIPLE_CHOICE: exact option text; NUMBER_INPUT: a number)",
      "items": ["Only for ORDERING: items to arrange"],
      "correctOrder": ["Only for ORDERING: the same items in correct order"],
      "solutionExpression": "Only for numeric answers: arithmetic that equals correctAnswer, e.g. (24 * 3) - 5",
      "points": 10
    }
  ],
  "answerKey": { "${section.id}_q1": "answer" },
  "rubric": {},
  "explanation": { "${section.id}_q1": "Step-by-step educational explanation." }
}`;

    let userPrompt = `Grade: ${studentProfile.grade} | Section: ${section.title} | Subject: ${section.subject} | Skill: ${skillTarget} | Theme: ${lessonPlan.theme}
Generate ${section.subject} Section content for ${section.id}.`;

    if (section.retryFeedback && section.retryFeedback.length > 0) {
      userPrompt += `

Your previous attempt was rejected for these reasons. Fix ALL of them:
${section.retryFeedback.map((e) => `- ${e}`).join("\n")}`;
    }

    return { systemPrompt, userPrompt };
  }
}
