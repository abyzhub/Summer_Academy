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

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}
