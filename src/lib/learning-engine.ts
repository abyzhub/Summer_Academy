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

const DIFFICULTY_LADDER = ["Beginner", "Intermediate", "Advanced", "Challenge"] as const;

/**
 * Determine which learning domains a question belongs to.
 * Keywords are matched on word boundaries so e.g. "summer" doesn't count as "sum" or "already" as "read".
 */
export function classifyQuestionDomains(
  sectionTitle: string,
  sectionSubject: string,
  questionText: string,
  questionType: string
): LearningDomain[] {
  const domains: Set<LearningDomain> = new Set();
  const text = (questionText + " " + sectionTitle + " " + sectionSubject).toLowerCase();
  const subject = (sectionSubject + " " + sectionTitle).toLowerCase();
  const has = (pattern: RegExp) => pattern.test(text);

  // Grammar
  if (has(/\b(grammar|verbs?|nouns?|adjectives?|adverbs?|pronouns?|punctuation|semicolons?|commas?|apostrophes?|tenses?|conjunctions?)\b/)) {
    domains.add("Grammar");
  }

  // Spelling
  if (has(/\b(spell|spelling|spelled|spelt|missing letters?)\b/)) {
    domains.add("Spelling");
  }

  // Vocabulary
  if (has(/\b(vocab|vocabulary|definitions?|meanings?|synonyms?|antonyms?|opposites?)\b/)) {
    domains.add("Vocabulary");
  }

  // Reading & Inference
  if (/\b(reading|comprehension)\b/.test(subject) || has(/\b(passage|author|according to the (text|story|passage))\b/)) {
    domains.add("Reading");
    if (has(/\b(why|infer|inference|suggests?|reasons?|explain)\b/)) {
      domains.add("Inference");
    }
  }

  // Long Division
  if (has(/\b(divide|divided|division|share[sd]? equally)\b/) || text.includes("÷")) {
    domains.add("Long Division");
    domains.add("Maths");
  }

  // Fractions
  if (has(/\b(fractions?|denominators?|numerators?|halves|quarters?)\b/) || has(/\b\d+\s*\/\s*\d+\b/)) {
    domains.add("Fractions");
    domains.add("Maths");
  }

  // Decimals
  if (has(/\b(decimals?|tenths|hundredths)\b/) || has(/\b\d+\.\d+\b/)) {
    domains.add("Decimals");
    domains.add("Maths");
  }

  // Maths (General)
  if (
    /\bmaths?\b/.test(subject) ||
    has(/\b(maths?|calculate|add|addition|sum|total|subtract|minus|plus|multiply|times|solve)\b/) ||
    questionType === "NUMBER_INPUT"
  ) {
    domains.add("Maths");
  }

  // Geography
  if (has(/\b(geography|capitals?|country|countries|oceans?|seas?|continents?|rivers?|mountains?|maps?)\b/)) {
    domains.add("Geography");
  }

  // Writing
  if (has(/\b(essay|story|write|writing|describe|paragraph)\b/) || questionType === "LONG_TEXT" || questionType === "PARAGRAPH_ANSWER") {
    domains.add("Writing");
  }

  // Fallback defaults based on subject
  if (domains.size === 0) {
    if (subject.includes("math")) domains.add("Maths");
    else if (subject.includes("eng") || subject.includes("grammar")) domains.add("Grammar");
    else if (subject.includes("geo")) domains.add("Geography");
    else domains.add("Reading");
  }

  return Array.from(domains);
}

function shiftDifficulty(current: string, steps: number): string {
  const idx = DIFFICULTY_LADDER.indexOf(current as (typeof DIFFICULTY_LADDER)[number]);
  const base = idx === -1 ? 1 : idx; // Unknown values are treated as Intermediate
  const next = Math.min(DIFFICULTY_LADDER.length - 1, Math.max(0, base + steps));
  return DIFFICULTY_LADDER[next];
}

/**
 * Deterministically evaluate recommendation & next difficulty level based on domain metrics.
 * Difficulty only ever moves one level per attempt, so a parent override is adjusted gradually
 * rather than being thrown away.
 */
export function evaluateDomainRecommendation(
  avgAccuracy: number,
  attemptsCount: number,
  currentDifficulty: string = "Intermediate"
): RecommendationResult {
  const current = shiftDifficulty(currentDifficulty, 0);

  // Rule set 1: Challenge (reached from Advanced, and kept while performance stays this high)
  if (avgAccuracy >= 92 && attemptsCount >= 2 && (current === "Advanced" || current === "Challenge")) {
    return {
      recommendation: "Challenge",
      nextDifficulty: "Challenge",
      reason: `Flawless mastery (${Math.round(avgAccuracy)}% recent accuracy across ${attemptsCount} attempts). Ready for Super Challenge & Speed Quests!`,
    };
  }

  // Rule set 2: Increase difficulty (never past Advanced here; Challenge needs rule 1)
  if (avgAccuracy >= 82 && attemptsCount >= 1) {
    if (current === "Challenge" || current === "Advanced") {
      return {
        recommendation: "Keep same",
        nextDifficulty: current,
        reason:
          current === "Challenge"
            ? `Strong performance (${Math.round(avgAccuracy)}% recent accuracy). Staying at Challenge level.`
            : `Strong performance (${Math.round(avgAccuracy)}% recent accuracy). Keep it above 92% to unlock Challenge level.`,
      };
    }
    const nextDiff = shiftDifficulty(current, 1);
    return {
      recommendation: "Increase difficulty",
      nextDifficulty: nextDiff,
      reason: `Strong performance (${Math.round(avgAccuracy)}% recent accuracy). Increase difficulty to ${nextDiff} for greater growth.`,
    };
  }

  // Rule set 3: Keep same
  if (avgAccuracy >= 65) {
    return {
      recommendation: "Keep same",
      nextDifficulty: current,
      reason: `Steady learning zone (${Math.round(avgAccuracy)}% recent accuracy). Maintain current ${current} difficulty to consolidate skills.`,
    };
  }

  // Rule set 4: Focus & Support (step down one level)
  const lower = shiftDifficulty(current, -1);
  return {
    recommendation: "Focus & Support",
    nextDifficulty: lower,
    reason: `Requires reinforcement (${Math.round(avgAccuracy)}% recent accuracy). Moving to ${lower} for targeted support.`,
  };
}
