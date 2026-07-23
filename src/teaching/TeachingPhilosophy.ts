export interface TeachingPhilosophyModel {
  themePreference: string;
  englishExpectation: string;
  questionQuality: string;
  aesthetic: string;
  targetEngagementDuration: string;
  difficultyCalibration: string;
  readingPassagesPreference: string;
  grammarFocus: string;
  mathsFocus: string;
  geographyFocus: string;
  vocabularyMandate: string;
  stretchChallengeMandate: string;
  knowledgeNuggetMandate: string;
  varietyMandate: string;
  principles: string[];
}

/**
 * Summer Academy Core Teaching Philosophy.
 * Non-editable by students or parents. Injected into every AI prompt build.
 */
export const TEACHING_PHILOSOPHY: TeachingPhilosophyModel = {
  themePreference: "Prefer informative real-world themes over fictional stories unless explicitly requested.",
  englishExpectation: "Assume the student is a native English speaker. Vocabulary and grammar should reflect this and should not be artificially simplified.",
  questionQuality: "Avoid trivial, obvious or repetitive questions. Every question should require thought appropriate to the student's level.",
  aesthetic: "Worksheets must resemble premium, publication-grade educational workbook pages (DK / CGP style).",
  targetEngagementDuration: "30-45 minutes of active, high-rigor student engagement.",
  difficultyCalibration: "Always calibrated ONE NOTCH ABOVE standard school curriculum grade level to foster academic growth.",
  readingPassagesPreference: "Prefer non-fiction informative stories and articles that teach real world science, history, nature, or technology knowledge.",
  grammarFocus: "Emphasize structural reasoning, sentence editing, rewriting, and context explanation over rote memorization.",
  mathsFocus: "Favor multi-step real-world word problems and logical reasoning over repetitive mechanical arithmetic drills.",
  geographyFocus: "Progressively introduce physical geography (landforms, climate systems, tectonic plates, ocean currents, ecosystems).",
  vocabularyMandate: "Always include ambitious, high-utility academic vocabulary tailored to student grade level.",
  stretchChallengeMandate: "Always include at least one stretch challenge question (difficulty 8-10/10) to test critical thinking and synthesis.",
  knowledgeNuggetMandate: "Always include one Knowledge Nugget that previews tomorrow's concept to spark forward-looking curiosity.",
  varietyMandate: "Avoid repetitive questions and maximize question format variety across every worksheet section.",
  principles: [
    "Worksheets should feel like premium workbook pages.",
    "Every worksheet should teach at least one new concept rather than simply assessing existing knowledge.",
    "One worksheet should take approximately 30–45 minutes.",
    "Difficulty should default to one notch above curriculum.",
    "Questions should encourage reasoning instead of memorisation.",
    "Prefer non-fiction reading passages unless another theme is selected.",
    "Reading passages should teach real knowledge.",
    "Grammar should focus on editing, rewriting and explanation.",
    "Maths should favour word problems and reasoning over repetitive arithmetic.",
    "Geography should progressively introduce physical geography.",
    "Vocabulary should be ambitious but age appropriate.",
    "Include one stretch challenge whenever appropriate.",
    "Include one Knowledge Nugget that teaches tomorrow's concept.",
    "Avoid repetitive questions.",
    "Maximise variety.",
  ],
};

export function getTeachingPhilosophyPromptBlock(): string {
  return `
======================================================
TEACHING PHILOSOPHY & PEDAGOGICAL MANDATES:
======================================================
1. WORKBOOK AESTHETIC: Content must resemble publication-grade primary workbooks (DK/CGP style).
2. DURATION (30-45 MIN): Designed for depth, active problem solving, and focused engagement.
3. RIGOR (ONE NOTCH ABOVE SCHOOL): Challenge student one notch beyond typical school defaults.
4. NON-FICTION REAL KNOWLEDGE: Reading passages MUST be non-fiction that teaches real science, history, nature, or technology.
5. REASONING OVER MEMORIZATION: Grammar tasks must focus on editing, rewriting, sentence structure, and context explanation.
6. WORD PROBLEMS OVER DRILLS: Maths must prioritize multi-step word problems and logical reasoning over repetitive arithmetic.
7. PHYSICAL GEOGRAPHY: Progressively introduce physical geography (landforms, climate, tectonic plates, marine ecosystems).
8. VOCABULARY EXPANSION: Teach ambitious, age-appropriate high-utility academic vocabulary.
9. STRETCH CHALLENGE: Always include high-rigor stretch challenge tasks (difficulty 8-10/10).
10. TOMORROW'S KNOWLEDGE NUGGET: Introduce forward-looking knowledge nuggets previewing upcoming concepts.
11. VARIETY: Avoid repetitive question templates; maximize format and prompt variety.
======================================================`;
}
