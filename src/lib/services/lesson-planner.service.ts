import { prisma } from "@/lib/prisma";
import { getStudentDomainAnalytics } from "@/repositories/analytics.repository";
import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { getNextSkillToTeach, getCurriculumSkillById } from "@/lib/curriculum/CurriculumMap";
import { getExpandedStudentProfile } from "./student-profile.service";

const THEMES = [
  "Cosmic Space Voyager & Astronomy",
  "Deep Sea Submarine Expedition",
  "Ancient Civilizations & Artifact Mysteries",
  "Jungle Safari & Wildlife Conservation",
  "Time Traveler Chronicles & Historical Inventions",
  "Mountain Summit Expedition & Wilderness Survival",
];

const GRADE_CONSTRAINTS: Record<string, string[]> = {
  "2nd Class": ["Passive voice", "Subjunctive mood", "Negative exponents", "Abstract algebra"],
  "3rd Class": ["Passive voice", "Subjunctive mood", "Trigonometry", "Nuclear physics"],
  "4th Class": ["Passive voice", "Subjunctive mood", "Calculus", "Differential equations"],
  "5th Class": ["Passive voice", "Subjunctive mood", "Calculus", "Organic chemistry"],
};

/**
 * Pure TypeScript Deterministic Lesson Planner.
 * Queries CurriculumMap.ts to decide what skills to teach next based on completed concepts and domain analytics (NO AI).
 */
export async function generateDeterministicLessonPlan(studentId: string): Promise<LessonPlan> {
  const profile = await getExpandedStudentProfile(studentId);
  const domainAnalytics = await getStudentDomainAnalytics(studentId);
  const gradeKey = profile.grade in GRADE_CONSTRAINTS ? profile.grade : "5th Class";

  // Pick deterministic theme based on student ID char codes + total XP
  const themeIdx = (studentId.charCodeAt(studentId.length - 1) + profile.totalXP) % THEMES.length;
  const theme = THEMES[themeIdx];

  // Build domain level lookup (Beginner/Intermediate/Advanced/Challenge, including parent overrides)
  const domainLevelMap: Record<string, string> = {};
  domainAnalytics.forEach((d) => {
    domainLevelMap[d.domain.toLowerCase()] = d.difficulty;
  });

  // Prerequisites are stored as skill IDs; the AI needs their human-readable names
  const prerequisiteNames = (ids: string[]) => ids.map((id) => getCurriculumSkillById(id)?.name).filter((n): n is string => !!n);

  // Only real curriculum skills (not grade fallbacks) can be marked as mastered
  const trackableSkillId = (id: string) => (getCurriculumSkillById(id) ? id : undefined);

  // Section difficulty follows the domain's current level, so level-ups (and parent overrides)
  // shown in the Learning Engine actually change the next worksheet
  const LEVEL_OFFSET: Record<string, number> = { Beginner: -2, Intermediate: 0, Advanced: 1, Challenge: 2 };
  const getDifficulty = (domainName: string, base: number): number => {
    const level = domainLevelMap[domainName.toLowerCase()];
    const offset = level !== undefined ? LEVEL_OFFSET[level] ?? 0 : 0;
    return Math.min(10, Math.max(1, base + offset));
  };

  const constraints = GRADE_CONSTRAINTS[gradeKey] || GRADE_CONSTRAINTS["5th Class"];

  // Query CurriculumMap.ts for next skills to teach per domain
  const nextGrammarSkill = getNextSkillToTeach("Grammar", profile.completedConcepts, profile.grade);
  const nextVocabSkill = getNextSkillToTeach("Vocabulary", profile.completedConcepts, profile.grade);
  const nextMathSkill = getNextSkillToTeach("Maths", profile.completedConcepts, profile.grade);
  const nextReadingSkill = getNextSkillToTeach("Reading", profile.completedConcepts, profile.grade);
  const nextWritingSkill = getNextSkillToTeach("Writing", profile.completedConcepts, profile.grade);
  const nextGeoSkill = getNextSkillToTeach("Geography", profile.completedConcepts, profile.grade);

  const sections: LessonPlanSection[] = [
    {
      id: "sec_1",
      title: `1. Grammar: ${nextGrammarSkill.name}`,
      subject: "Grammar",
      difficulty: getDifficulty("grammar", nextGrammarSkill.difficulty),
      estimatedMinutes: 8,
      skills: [nextGrammarSkill.name, ...prerequisiteNames(nextGrammarSkill.prerequisites)],
      curriculumSkillId: trackableSkillId(nextGrammarSkill.id),
      questionTypes: ["FILL_IN_BLANK", "MULTIPLE_CHOICE"],
      questionCount: 2,
      constraints,
      teachingNotes: [nextGrammarSkill.description],
      knowledgeGoals: [`Master ${nextGrammarSkill.name} with accuracy >= ${nextGrammarSkill.estimatedMasteryThreshold}%`],
    },
    {
      id: "sec_2",
      title: `2. Vocabulary: ${nextVocabSkill.name}`,
      subject: "Vocabulary",
      difficulty: getDifficulty("vocabulary", nextVocabSkill.difficulty),
      estimatedMinutes: 7,
      skills: [nextVocabSkill.name, "Context Clues", "Word-Definition Association"],
      curriculumSkillId: trackableSkillId(nextVocabSkill.id),
      questionTypes: ["MATCHING"],
      questionCount: 1, // 1 MATCHING question with 4-5 term pairs
      constraints,
      teachingNotes: [nextVocabSkill.description],
      knowledgeGoals: [`Match definitions for ${nextVocabSkill.name}`],
    },
    {
      id: "sec_3",
      title: `3. Maths: ${nextMathSkill.name}`,
      subject: "Maths",
      difficulty: getDifficulty("maths", nextMathSkill.difficulty),
      estimatedMinutes: 10,
      skills: [nextMathSkill.name, "Real-world word problems", "Logical reasoning"],
      curriculumSkillId: trackableSkillId(nextMathSkill.id),
      questionTypes: ["NUMBER_INPUT", "MULTIPLE_CHOICE"],
      questionCount: 2,
      constraints: [...constraints, "Complex algebra"],
      teachingNotes: [nextMathSkill.description],
      knowledgeGoals: [`Solve multi-step problems involving ${nextMathSkill.name}`],
    },
    {
      id: "sec_4",
      title: `4. Reading: ${nextReadingSkill.name}`,
      subject: "Reading",
      difficulty: getDifficulty("reading", nextReadingSkill.difficulty),
      estimatedMinutes: 10,
      skills: [nextReadingSkill.name, "Textual inference", "Main idea identification"],
      curriculumSkillId: trackableSkillId(nextReadingSkill.id),
      questionTypes: ["PARAGRAPH_ANSWER", "MULTIPLE_CHOICE"],
      questionCount: 2,
      constraints,
      teachingNotes: [nextReadingSkill.description],
      knowledgeGoals: [`Apply ${nextReadingSkill.name} to non-fiction reading passage`],
      requiresPassage: true,
    },
    {
      id: "sec_5",
      title: `5. Physical Geography: ${nextGeoSkill.name}`,
      subject: "Geography",
      difficulty: getDifficulty("geography", nextGeoSkill.difficulty),
      estimatedMinutes: 5,
      skills: [nextGeoSkill.name, "Physical Earth Systems"],
      curriculumSkillId: trackableSkillId(nextGeoSkill.id),
      questionTypes: ["FILL_IN_BLANK", "MULTIPLE_CHOICE"],
      questionCount: 2,
      constraints,
      teachingNotes: [nextGeoSkill.description],
      knowledgeGoals: [`Identify key features of ${nextGeoSkill.name}`],
      isChallenge: true,
    },
    {
      id: "sec_6",
      title: `6. Super Challenge & Writing: ${nextWritingSkill.name}`,
      subject: "Creative Writing",
      difficulty: getDifficulty("writing", 9),
      estimatedMinutes: 8,
      skills: [nextWritingSkill.name, "Descriptive Writing", "Vocabulary Application"],
      curriculumSkillId: trackableSkillId(nextWritingSkill.id),
      questionTypes: ["LONG_TEXT"],
      questionCount: 1,
      constraints,
      teachingNotes: [nextWritingSkill.description],
      knowledgeGoals: [`Synthesize learned skills into creative written expression for ${nextWritingSkill.name}`],
      isSuperChallenge: true,
    },
  ];

  const totalMins = sections.reduce((acc, s) => acc + s.estimatedMinutes, 0);
  const overallDifficulty = Math.round(sections.reduce((acc, s) => acc + s.difficulty, 0) / sections.length);

  const plan: LessonPlan = {
    studentId: profile.id,
    studentName: profile.name,
    studentGrade: profile.grade,
    theme,
    targetDuration: `${totalMins} minutes`,
    overallDifficulty,
    sections,
    createdAt: new Date(),
  };

  // Persist Lesson Plan to DB
  const createdDbPlan = await prisma.lessonPlan.create({
    data: {
      studentId: profile.id,
      title: `${theme}: ${profile.grade} Curriculum Map Plan`,
      description: `Deterministic ${totalMins} min lesson plan derived from CurriculumMap.ts.`,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: "ASSIGNED",
      jsonPlan: JSON.stringify(plan),
    },
  });

  plan.id = createdDbPlan.id;
  return plan;
}
