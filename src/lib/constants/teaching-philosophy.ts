/**
 * Core Pedagogical Teaching Philosophy for Summer Academy.
 * Defines the non-negotiable guidelines for worksheet quality, difficulty, and feel.
 * This philosophy is injected into every AI generation request across all domain generators.
 */
export const TEACHING_PHILOSOPHY = {
  aesthetic: "Worksheets must resemble premium, publication-grade educational workbook pages (DK / CGP style).",
  targetEngagementMinutes: "30-45 minutes of active, high-rigor student engagement.",
  difficultyRigor: "Always calibrated ONE NOTCH ABOVE standard school grade level to foster academic growth, unless explicitly overridden by parent preference.",
  readingPassages: "Prefer non-fiction informative stories and articles. Reading must teach real-world knowledge (science, history, technology, nature).",
  grammarApproach: "Emphasize structural reasoning, sentence construction, and context application over rote memorization.",
  mathsApproach: "Favor multi-step real-world word problems and logical reasoning over repetitive mechanical arithmetic.",
  geographyApproach: "Progressively introduce physical geography (landforms, climate systems, tectonic plates, marine ecosystems).",
  vocabularyExpansion: "Always include dedicated vocabulary expansion featuring high-utility academic words.",
  stretchChallengeMandate: "Always include at least one stretch challenge question (difficulty 8-10/10) that tests critical thinking.",
  knowledgeNuggetMandate: "Always include one knowledge nugget that previews tomorrow's concept to spark curiosity.",
};

export function getTeachingPhilosophySystemPrompt(): string {
  return `
======================================================
SUMMER ACADEMY TEACHING PHILOSOPHY & MANDATES:
======================================================
1. PREMIUM WORKBOOK FEEL: Content must feel like a premium, publication-grade workbook (DK/CGP quality).
2. 30-45 MINUTE ENGAGEMENT: Designed for depth, active problem solving, and focused engagement.
3. RIGOR (ONE NOTCH ABOVE SCHOOL): Challenge the student one notch beyond typical school grade level defaults.
4. NON-FICTION REAL KNOWLEDGE: Reading passages MUST be engaging non-fiction that teaches real science, history, nature, or technology facts.
5. REASONING OVER MEMORIZATION: Grammar and language tasks must test reasoning, sentence structure, and context.
6. WORD PROBLEMS OVER DRILLS: Maths must prioritize real-world word problems and logical reasoning over repetitive drills.
7. PHYSICAL GEOGRAPHY: Progressively introduce physical geography (landforms, climate, tectonic plates, ecosystems).
8. VOCABULARY EXPANSION: Always teach high-utility academic vocabulary.
9. STRETCH CHALLENGES: Include high-rigor stretch challenge tasks (difficulty 8-10/10).
10. TOMORROW'S KNOWLEDGE NUGGET: Introduce forward-looking knowledge nuggets that preview upcoming concepts.
======================================================`;
}
