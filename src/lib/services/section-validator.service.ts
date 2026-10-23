import { LessonPlanSection } from "@/types/pipeline.types";
import { GeneratedSectionData } from "./section-ai-generator.service";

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

    return {
      isValid: errors.length === 0,
      errors,
    };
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
