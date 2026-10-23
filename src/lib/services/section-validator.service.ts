import { LessonPlanSection } from "@/types/pipeline.types";
import { GeneratedSectionData } from "./section-ai-generator.service";
import { evaluateArithmetic } from "@/lib/math-expression";
import { parseNumericOrTimeValue } from "@/lib/worksheet-loader";

// Generic texts the normalizer substitutes when the AI omitted the question text
const PLACEHOLDER_TEXTS = [
  "select the correct option:",
  "calculate and type the numeric answer:",
  "question",
];

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * SectionValidator Service.
 * Validates generated section content quality and constraints before accepting a section.
 * If validation fails, the generator retries ONLY the failed section.
 */
export class SectionValidator {
  public static validateSection(sec: LessonPlanSection, data: GeneratedSectionData): ValidationResult {
    const errors: string[] = [];

    if (!data.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
      errors.push(`Section ${sec.id} (${sec.title}): Generated questions array is empty.`);
      return { isValid: false, errors };
    }

    // 1. Question count check
    if (data.questions.length < sec.questionCount) {
      errors.push(`Section ${sec.id}: Expected at least ${sec.questionCount} questions, got ${data.questions.length}.`);
    }

    // 2. Question type check
    for (const q of data.questions) {
      if (!(sec.questionTypes as string[]).includes(String(q.type))) {
        errors.push(`Section ${sec.id}: Question ${q.id} type '${q.type}' is not in allowed types [${sec.questionTypes.join(", ")}].`);
      }
    }

    // 3. Duplicate question prompt check
    const textSet = new Set<string>();
    for (const q of data.questions) {
      const qObj = q as Record<string, unknown>;
      const text = String(qObj.text || qObj.template || "").trim().toLowerCase();
      if (text) {
        if (textSet.has(text)) {
          errors.push(`Section ${sec.id}: Duplicate question prompt found: "${text.substring(0, 30)}...".`);
        }
        textSet.add(text);
      }
    }

    // 4. Domain-specific checks
    const subj = sec.subject.toLowerCase();

    if (subj.includes("reading") || subj.includes("comprehension") || sec.requiresPassage) {
      if (!data.passage || typeof data.passage !== "string") {
        errors.push(`Reading Section ${sec.id}: Passage is missing.`);
      } else {
        const wordCount = data.passage.split(/\s+/).filter(Boolean).length;
        if (wordCount < 100) {
          errors.push(`Reading Section ${sec.id}: Passage is too short (${wordCount} words, expected >= 100).`);
        }
      }
    }

    if (subj.includes("vocab") || sec.questionTypes.includes("MATCHING")) {
      for (const q of data.questions) {
        const qObj = q as Record<string, unknown>;
        const dataObj = data as unknown as Record<string, unknown>;
        if (qObj.type === "MATCHING") {
          const pairs = qObj.pairs || dataObj.pairs || [];
          if (!Array.isArray(pairs) || pairs.length < 3) {
            errors.push(`Vocabulary Section ${sec.id}: MATCHING question requires at least 3-4 term-definition pairs.`);
          }
        }
      }
    }

    if (subj.includes("grammar") || sec.questionTypes.includes("FILL_IN_BLANK")) {
      for (const q of data.questions) {
        const qObj = q as Record<string, unknown>;
        if (qObj.type === "FILL_IN_BLANK") {
          const template = String(qObj.template || "");
          if (!/\[blank\d*\]/.test(template)) {
            errors.push(`Grammar Section ${sec.id}: FILL_IN_BLANK question missing '[blank1]' tag in template.`);
          }
        }
      }
    }

    // 5. Every question must be gradable: answers present and consistent with the question shape
    for (const q of data.questions) {
      errors.push(...SectionValidator.validateAnswerShape(sec.id, q, data.answerKey?.[String(q.id)]));
    }

    // 6. Every question must be answerable from what the student actually sees
    const passageWords = typeof data.passage === "string" ? data.passage.split(/\s+/).filter(Boolean).length : 0;
    for (const q of data.questions) {
      errors.push(...SectionValidator.validateContext(sec.id, q, passageWords));
    }

    // 7. Maths answers are verified by evaluating the AI's own solution expression
    const isMathsSection = subj.includes("math") || !!sec.isChallenge || !!sec.isSuperChallenge;
    for (const q of data.questions) {
      errors.push(...SectionValidator.validateMathsAnswer(sec.id, q, data.answerKey?.[String(q.id)], isMathsSection));
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  private static validateContext(secId: string, q: Record<string, unknown>, passageWords: number): string[] {
    const errors: string[] = [];
    const label = `Section ${secId}: Question ${q.id}`;
    const text = String(q.text || "").trim();
    const lower = text.toLowerCase();
    const options = Array.isArray(q.options) ? q.options.map(String) : [];
    const hasQuotedSnippet = /["“'‘][^"”’]{2,}["”'’]/.test(text);

    if (!text || (PLACEHOLDER_TEXTS.includes(lower) && q.type !== "FILL_IN_BLANK")) {
      errors.push(`${label} has no real question text. Write the full question.`);
    }

    // Formatting the student can't see
    if (/\b(underlined|in bold|bolded|highlighted|in italics|circled)\b/.test(lower)) {
      errors.push(`${label} refers to underlined/bold/highlighted text, which cannot be displayed. Quote the word or sentence instead.`);
    }

    // Reading references without a passage on screen
    if (passageWords < 50 && /\b(the|this) (passage|text|story|article|extract|poem|paragraph)\b|\baccording to the\b/.test(lower)) {
      errors.push(`${label} refers to a passage/story but the section has no passage. Make the question self-contained.`);
    }

    // "the sentence" / "the word" must be quoted in the question (or be the options themselves)
    const optionsAreSentences = options.length > 0 && options.every((o) => o.trim().split(/\s+/).length >= 4);
    const hasTemplate = q.type === "FILL_IN_BLANK" && /\[blank\d*\]/.test(String(q.template || ""));
    if (
      /\b(the|this|following) sentence\b|\bsentence (below|above)\b/.test(lower) &&
      !hasQuotedSnippet && !/:\s*\S+(\s+\S+){3,}/.test(text) && !optionsAreSentences && !hasTemplate
    ) {
      errors.push(`${label} mentions "the sentence" but does not include it. Put the full sentence in quotes inside "text".`);
    }
    // Only flag clear references to an unseen word ("What does the word mean?", "the word below"),
    // not self-contained ones like "Choose the word that means happy"
    if (/\bthe (word|phrase)\s*(mean|means|above|below)\b/.test(lower) && !hasQuotedSnippet && !hasTemplate) {
      errors.push(`${label} mentions "the word" but does not say which word. Quote the word inside "text".`);
    }

    // Fill-in blanks need a clue about the expected word form
    if (q.type === "FILL_IN_BLANK") {
      const blanks = Array.isArray(q.blanks) ? (q.blanks as Array<Record<string, unknown>>) : [];
      const missingClue = blanks.some((b) => !String(b.hint ?? "").trim() && !String(b.baseVerb ?? "").trim());
      if (missingClue) {
        errors.push(`${label} (FILL_IN_BLANK) every blank needs a "hint" saying what to write (e.g. "past tense of 'swim'", "plural noun", "a word meaning 'necessary'").`);
      }
    }

    return errors;
  }

  private static validateMathsAnswer(secId: string, q: Record<string, unknown>, keyed: unknown, isMathsSection: boolean): string[] {
    const label = `Section ${secId}: Question ${q.id}`;
    const needsCheck = q.type === "NUMBER_INPUT" || (isMathsSection && q.type === "MULTIPLE_CHOICE");
    if (!needsCheck) return [];

    const answer = q.correctAnswer !== undefined && q.correctAnswer !== null && q.correctAnswer !== "" ? q.correctAnswer : keyed;
    const target = parseNumericOrTimeValue(answer);
    // Non-numeric multiple choice (e.g. "Yes", "a right angle") can't be checked arithmetically
    if (q.type === "MULTIPLE_CHOICE" && !target) return [];

    const expression = String(q.solutionExpression ?? "").trim();
    if (!expression) {
      return [`${label} needs a "solutionExpression" (plain arithmetic using the numbers in the problem, e.g. "(24 * 3) - 5") so the answer can be verified.`];
    }

    const computed = evaluateArithmetic(expression);
    if (computed === null) {
      return [`${label} solutionExpression "${expression}" is not valid arithmetic (use only numbers, + - * / and brackets).`];
    }
    if (!target) {
      return [`${label} correctAnswer "${String(answer)}" is not a number.`];
    }

    const expected = target.numericValue;
    const tolerance = Math.max(1e-6, Math.abs(expected) * 1e-9);
    // Allow a minutes answer for a time problem whose expression is in minutes
    const matches =
      Math.abs(computed - expected) <= tolerance ||
      (target.timeInMinutes !== undefined && Math.abs(computed - target.timeInMinutes) <= 1e-6);
    if (!matches) {
      return [`${label} correctAnswer ${String(answer)} does not match its own solutionExpression "${expression}" = ${Number(computed.toFixed(6))}. Re-check the arithmetic.`];
    }
    return [];
  }

  private static validateAnswerShape(secId: string, q: Record<string, unknown>, keyed: unknown): string[] {
    const errors: string[] = [];
    const label = `Section ${secId}: Question ${q.id}`;
    const hasValue = (v: unknown) => v !== undefined && v !== null && v !== "";

    if (!q.id) errors.push(`Section ${secId}: A question is missing its id.`);
    if (typeof q.points !== "number" || !(q.points > 0)) {
      errors.push(`${label} must have a positive numeric "points" value.`);
    }

    const answer = hasValue(q.correctAnswer) ? q.correctAnswer : keyed;

    switch (q.type) {
      case "MULTIPLE_CHOICE": {
        const options = Array.isArray(q.options) ? q.options.map((o) => String(o).trim().toLowerCase()) : [];
        if (options.length < 2) errors.push(`${label} (MULTIPLE_CHOICE) needs at least 2 options.`);
        if (!hasValue(answer)) {
          errors.push(`${label} (MULTIPLE_CHOICE) has no correctAnswer.`);
        } else if (options.length > 0 && !options.includes(String(answer).trim().toLowerCase())) {
          errors.push(`${label} (MULTIPLE_CHOICE) correctAnswer "${answer}" must exactly match one of the options.`);
        }
        break;
      }
      case "FILL_IN_BLANK": {
        const blanks = Array.isArray(q.blanks) ? (q.blanks as Array<Record<string, unknown>>) : [];
        const tagCount = (String(q.template || "").match(/\[blank\d*\]/gi) || []).length;
        if (blanks.length === 0) errors.push(`${label} (FILL_IN_BLANK) has no blanks.`);
        if (tagCount !== blanks.length) {
          errors.push(`${label} (FILL_IN_BLANK) has ${tagCount} [blankN] tags but ${blanks.length} blanks.`);
        }
        if (blanks.some((b) => !hasValue(b.correctAnswer))) {
          errors.push(`${label} (FILL_IN_BLANK) every blank needs a correctAnswer.`);
        }
        break;
      }
      case "NUMBER_INPUT":
        if (!hasValue(answer) || !/\d/.test(String(answer))) {
          errors.push(`${label} (NUMBER_INPUT) needs a numeric correctAnswer.`);
        }
        break;
      case "MATCHING": {
        const pairs = Array.isArray(q.pairs) ? (q.pairs as Array<Record<string, unknown>>) : [];
        if (pairs.some((p) => !hasValue(p.left) || !hasValue(p.right))) {
          errors.push(`${label} (MATCHING) every pair needs a left and right value.`);
        }
        break;
      }
      case "ORDERING": {
        const items = Array.isArray(q.items) ? q.items : Array.isArray(q.options) ? q.options : [];
        if (items.length < 2) errors.push(`${label} (ORDERING) needs at least 2 items.`);
        const order = Array.isArray(q.correctOrder) ? q.correctOrder : Array.isArray(keyed) ? keyed : null;
        if (order && order.length !== items.length) {
          errors.push(`${label} (ORDERING) correctOrder must contain the same items as "items".`);
        }
        break;
      }
    }

    return errors;
  }
}
