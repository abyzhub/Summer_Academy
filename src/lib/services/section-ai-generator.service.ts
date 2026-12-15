import { vwarn } from "@/lib/logger";
import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { ExpandedStudentProfile } from "./student-profile.service";
import { SectionValidator } from "./section-validator.service";

import { generateReadingSection } from "./generators/reading.generator";
import { generateGrammarSection } from "./generators/grammar.generator";
import { generateMathsSection } from "./generators/maths.generator";
import { generateSpellingSection } from "./generators/spelling.generator";
import { generateVocabularySection } from "./generators/vocabulary.generator";
import { generateGeographySection } from "./generators/geography.generator";
import { generateWritingSection } from "./generators/writing.generator";
import { generateKnowledgeNuggetSection } from "./generators/knowledge-nugget.generator";
import { generateChallengeSection } from "./generators/challenge.generator";

export interface GeneratedSectionData {
  sectionId: string;
  title: string;
  subject: string;
  instructions: string;
  passage?: string;
  isChallenge?: boolean;
  isSuperChallenge?: boolean;
  curriculumSkillId?: string;
  questions: Array<Record<string, unknown>>;
  answerKey: Record<string, unknown>;
  rubric: Record<string, Record<string, unknown>>;
  explanation: Record<string, string>;
}

/**
 * AI Content Generator Router & Section Validator.
 * Dispatches a LessonPlanSection to its specialized domain generator.
 * Runs SectionValidator on generated output and retries ONLY the failed section if validation fails (max 2 retries).
 */
export async function generateSectionContent(
  studentId: string,
  studentProfile: ExpandedStudentProfile,
  plan: LessonPlan,
  baseSec: LessonPlanSection
): Promise<GeneratedSectionData> {
  const sec = baseSec;
  const maxAttempts = 3;
  let lastErrors: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // Tell the AI what was wrong last time instead of retrying blind
    const sec = lastErrors.length > 0 ? { ...baseSec, retryFeedback: lastErrors } : baseSec;
    try {
      let data: GeneratedSectionData;

      if (sec.isSuperChallenge) {
        data = await generateChallengeSection(studentId, studentProfile, plan, sec);
      } else {
        const subj = sec.subject.toLowerCase();

        if (subj.includes("reading") || subj.includes("comprehension")) {
          data = await generateReadingSection(studentId, studentProfile, plan, sec);
        } else if (subj.includes("grammar") || subj.includes("syntax")) {
          data = await generateGrammarSection(studentId, studentProfile, plan, sec);
        } else if (subj.includes("math")) {
          data = await generateMathsSection(studentId, studentProfile, plan, sec);
        } else if (subj.includes("spelling")) {
          data = await generateSpellingSection(studentId, studentProfile, plan, sec);
        } else if (subj.includes("vocab")) {
          data = await generateVocabularySection(studentId, studentProfile, plan, sec);
        } else if (subj.includes("geography") || subj.includes("earth")) {
          data = await generateGeographySection(studentId, studentProfile, plan, sec);
        } else if (subj.includes("writing")) {
          data = await generateWritingSection(studentId, studentProfile, plan, sec);
        } else if (subj.includes("knowledge") || subj.includes("science") || subj.includes("nugget")) {
          data = await generateKnowledgeNuggetSection(studentId, studentProfile, plan, sec);
        } else if (sec.isChallenge) {
          data = await generateChallengeSection(studentId, studentProfile, plan, sec);
        } else {
          data = await generateGrammarSection(studentId, studentProfile, plan, sec);
        }
      }

      const validation = SectionValidator.validateSection(sec, data);

      if (validation.isValid) {
        return { ...data, curriculumSkillId: sec.curriculumSkillId };
      }

      lastErrors = validation.errors;
      vwarn(`⚠️ Section ${sec.id} (${sec.title}) failed validation on Attempt ${attempt}/${maxAttempts}: ${validation.errors.join("; ")}. Retrying ONLY Section ${sec.id}...`);
    } catch (err) {
      lastErrors = [err instanceof Error ? err.message : String(err)];
      console.error(`Error generating section ${sec.id} (Attempt ${attempt}/${maxAttempts}):`, err);
    }
  }

  // Never ship content that failed validation: ungradable questions are worse than a missing section
  throw new Error(
    `Failed to generate valid content for section ${sec.id} after ${maxAttempts} attempts: ${lastErrors.join("; ")}`
  );
}
