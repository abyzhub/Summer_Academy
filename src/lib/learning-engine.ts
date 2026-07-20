export type LearningDomain =
  | "Grammar"
  | "Spelling"
  | "Vocabulary"
  | "Reading"
  | "Inference"
  | "Maths"
  | "Long Division"
  | "Fractions"
  | "Decimals"
  | "Geography"
  | "Writing";

export const ALL_LEARNING_DOMAINS: LearningDomain[] = [
  "Grammar",
  "Spelling",
  "Vocabulary",
  "Reading",
  "Inference",
  "Maths",
  "Long Division",
  "Fractions",
  "Decimals",
  "Geography",
  "Writing",
];

export type RecommendationType =
  | "Increase difficulty"
  | "Keep same"
  | "Focus & Support"
  | "Challenge";

export interface RecommendationResult {
  recommendation: RecommendationType;
  nextDifficulty: string; // "Beginner" | "Intermediate" | "Advanced" | "Challenge"
  reason: string;
}

/**
 * Determine which learning domains a question belongs to.
 */
export function classifyQuestionDomains(
  sectionTitle: string,
  sectionSubject: string,
  questionText: string,
  questionType: string
): LearningDomain[] {
  const domains: Set<LearningDomain> = new Set();
  const text = (questionText + " " + sectionTitle + " " + sectionSubject).toLowerCase();

  // Grammar
  if (text.includes("grammar") || text.includes("verb") || text.includes("noun") || text.includes("punctuation") || text.includes("semicolon") || text.includes("sentence")) {
    domains.add("Grammar");
  }

  // Spelling
  if (text.includes("spell") || text.includes("spelling") || text.includes("missing letter")) {
    domains.add("Spelling");
  }

  // Vocabulary
  if (text.includes("vocab") || text.includes("definition") || text.includes("meaning") || text.includes("synonym") || text.includes("opposite")) {
    domains.add("Vocabulary");
  }

  // Reading & Inference
  if (text.includes("comprehension") || text.includes("passage") || text.includes("read") || text.includes("author") || text.includes("text")) {
    domains.add("Reading");
    if (text.includes("why") || text.includes("explain") || text.includes("infer") || text.includes("crucial") || text.includes("reason")) {
      domains.add("Inference");
    }
  }

  // Long Division
  if (text.includes("divide") || text.includes("division") || text.includes("÷") || text.includes("/")) {
    domains.add("Long Division");
    domains.add("Maths");
  }

  // Fractions
  if (text.includes("fraction") || text.includes("1/2") || text.includes("1/4") || text.includes("3/4") || text.includes("denominator")) {
    domains.add("Fractions");
    domains.add("Maths");
  }

  // Decimals
  if (text.includes("decimal") || text.includes("0.") || text.includes("point")) {
    domains.add("Decimals");
    domains.add("Maths");
  }

  // Maths (General)
  if (text.includes("math") || text.includes("calculate") || text.includes("add") || text.includes("sum") || text.includes("solve") || questionType === "NUMBER_INPUT") {
    domains.add("Maths");
  }

  // Geography
  if (text.includes("geography") || text.includes("capital") || text.includes("country") || text.includes("ocean") || text.includes("sea") || text.includes("continent") || text.includes("earth")) {
    domains.add("Geography");
  }

  // Writing
  if (text.includes("essay") || text.includes("story") || text.includes("write") || text.includes("describe") || questionType === "LONG_TEXT" || questionType === "PARAGRAPH_ANSWER") {
    domains.add("Writing");
  }

  // Fallback defaults based on subject
  if (domains.size === 0) {
    if (sectionSubject.toLowerCase().includes("math")) domains.add("Maths");
    else if (sectionSubject.toLowerCase().includes("eng")) domains.add("Grammar");
    else if (sectionSubject.toLowerCase().includes("geo")) domains.add("Geography");
    else domains.add("Reading");
  }

  return Array.from(domains);
}

/**
 * Deterministically evaluate recommendation & next difficulty level based on domain metrics.
 */
export function evaluateDomainRecommendation(
  avgAccuracy: number,
  attemptsCount: number,
  currentDifficulty: string = "Intermediate"
): RecommendationResult {
  // Rule set 1: Challenge
  if (avgAccuracy >= 92 && attemptsCount >= 2 && currentDifficulty === "Advanced") {
    return {
      recommendation: "Challenge",
      nextDifficulty: "Challenge",
      reason: `Flawless mastery (${Math.round(avgAccuracy)}% avg across ${attemptsCount} attempts). Ready for Super Challenge & Speed Quests!`,
    };
  }

  // Rule set 2: Increase difficulty
  if (avgAccuracy >= 82 && attemptsCount >= 1) {
    const nextDiff = currentDifficulty === "Beginner" ? "Intermediate" : "Advanced";
    return {
      recommendation: "Increase difficulty",
      nextDifficulty: nextDiff,
      reason: `Strong performance (${Math.round(avgAccuracy)}% avg). Increase difficulty to ${nextDiff} for greater growth.`,
    };
  }

  // Rule set 3: Keep same
  if (avgAccuracy >= 65 && avgAccuracy < 82) {
    return {
      recommendation: "Keep same",
      nextDifficulty: currentDifficulty || "Intermediate",
      reason: `Steady learning zone (${Math.round(avgAccuracy)}% avg). Maintain current ${currentDifficulty} difficulty to consolidate skills.`,
    };
  }

  // Rule set 4: Focus & Support
  return {
    recommendation: "Focus & Support",
    nextDifficulty: "Beginner",
    reason: `Requires reinforcement (${Math.round(avgAccuracy)}% avg). Focus on fundamental exercises for targeted support.`,
  };
}
