import { prisma } from "@/lib/prisma";
import { getStudentDomainAnalytics } from "@/repositories/analytics.repository";
import { getSkillsForPlanner, StudentSkillView } from "@/repositories/student-skill.repository";
import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";
import { QuestionType } from "@/types/worksheet.types";
import { SUBJECTS, Subject, gradeNumber } from "@/lib/curriculum/frameworks";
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

const MAX_SECTIONS = 6;
const MAX_FOCUS_SECTIONS = 3;

// Section difficulty follows the subject's current level, so level-ups (and parent overrides)
// shown in the Learning Engine actually change the next worksheet
const LEVEL_OFFSET: Record<string, number> = { Beginner: -2, Intermediate: 0, Advanced: 1, Challenge: 2 };

interface SubjectSectionSpec {
  questionTypes: QuestionType[];
  questionCount: number;
  estimatedMinutes: number;
  requiresPassage?: boolean;
  isSuperChallenge?: boolean;
}

/** How each subject's section is shaped (question types, length), pitched by grade. */
function sectionSpecFor(subject: Subject, grade: number): SubjectSectionSpec {
  const young = grade <= 2;
  switch (subject) {
    case "Grammar":
      return { questionTypes: ["FILL_IN_BLANK", "MULTIPLE_CHOICE"], questionCount: 2, estimatedMinutes: 8 };
    case "Vocabulary":
      return { questionTypes: ["MATCHING"], questionCount: 2, estimatedMinutes: 7 };
    case "Maths":
      return { questionTypes: ["NUMBER_INPUT", "MULTIPLE_CHOICE"], questionCount: young ? 3 : 2, estimatedMinutes: 10 };
    case "Reading":
      return {
        questionTypes: young ? ["MULTIPLE_CHOICE", "PARAGRAPH_ANSWER"] : ["PARAGRAPH_ANSWER", "MULTIPLE_CHOICE"],
        questionCount: 2,
        estimatedMinutes: 10,
        requiresPassage: true,
      };
    case "Spelling":
      return { questionTypes: ["FILL_IN_BLANK", "MULTIPLE_CHOICE"], questionCount: 2, estimatedMinutes: 5 };
    case "Geography":
      return { questionTypes: ["FILL_IN_BLANK", "MULTIPLE_CHOICE"], questionCount: 2, estimatedMinutes: 5 };
    case "Writing":
      return { questionTypes: [young ? "PARAGRAPH_ANSWER" : "LONG_TEXT"], questionCount: 1, estimatedMinutes: 8, isSuperChallenge: true };
  }
}

/**
 * Deterministic lesson planner (no AI).
 * Builds sections from the child's own skill list: parent "focus" skills first, then the next skill
 * in each subject (rotating subjects between worksheets when there are more than fit).
 */
export async function generateDeterministicLessonPlan(studentId: string): Promise<LessonPlan> {
  const profile = await getExpandedStudentProfile(studentId);
  const [domainAnalytics, { focus, nextBySubject }, previousPlans] = await Promise.all([
    getStudentDomainAnalytics(studentId),
    getSkillsForPlanner(studentId),
    prisma.lessonPlan.count({ where: { studentId } }),
  ]);
  const grade = gradeNumber(profile.grade);
  const constraints = GRADE_CONSTRAINTS[profile.grade] || GRADE_CONSTRAINTS["5th Class"];

  // Pick deterministic theme based on student ID char codes + total XP
  const themeIdx = (studentId.charCodeAt(studentId.length - 1) + profile.totalXP) % THEMES.length;
  const theme = THEMES[themeIdx];

  const levelBySubject: Record<string, string> = {};
  domainAnalytics.forEach((d) => {
    levelBySubject[d.domain] = d.difficulty;
  });

  // 1. Focus skills, then 2. the next skill of each remaining subject, rotated so every subject gets turns
  type Pick = StudentSkillView & { prerequisiteNames: string[] };
  const picks: Pick[] = focus.slice(0, MAX_FOCUS_SECTIONS);
  const covered = new Set(picks.map((p) => p.subject));
  const offset = previousPlans % SUBJECTS.length;
  const rotated = [...SUBJECTS.slice(offset), ...SUBJECTS.slice(0, offset)];
  for (const subject of rotated) {
    if (picks.length >= MAX_SECTIONS) break;
    const next = nextBySubject.get(subject);
    if (next && !covered.has(subject)) {
      picks.push(next);
      covered.add(subject);
    }
  }

  if (picks.length === 0) {
    throw new Error(`${profile.name} has no active skills to practise. Add or resume skills in the parent dashboard.`);
  }

  // Keep a natural subject order on the page, with the writing challenge last
  picks.sort((a, b) => {
    const order = (p: Pick) => (p.subject === "Writing" ? 99 : SUBJECTS.indexOf(p.subject as Subject));
    return order(a) - order(b) || Number(b.focus) - Number(a.focus);
  });

  const sections: LessonPlanSection[] = picks.map((skill, idx) => {
    const subject = skill.subject as Subject;
    const spec = sectionSpecFor(subject, grade);
    const level = levelBySubject[subject];
    const difficulty = Math.min(10, Math.max(1, skill.difficulty + (level ? LEVEL_OFFSET[level] ?? 0 : 0)));

    return {
      id: `sec_${idx + 1}`,
      // "N. Subject: Skill name" — progress crediting also relies on this format
      title: `${idx + 1}. ${subject}: ${skill.name}`,
      subject,
      difficulty,
      estimatedMinutes: spec.estimatedMinutes,
      skills: [skill.name, ...skill.prerequisiteNames],
      questionTypes: spec.questionTypes,
      // Focus skills get an extra question so they are practised more
      questionCount: spec.questionCount + (skill.focus && spec.questionCount > 1 ? 1 : 0),
      constraints: subject === "Maths" ? [...constraints, "Complex algebra"] : constraints,
      teachingNotes: [skill.description || skill.name],
      knowledgeGoals: [`Master "${skill.name}" with at least ${skill.masteryThreshold}% accuracy`],
      requiresPassage: spec.requiresPassage,
      isSuperChallenge: spec.isSuperChallenge,
      curriculumSkillId: skill.skillId,
    };
  });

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
      title: `${theme}: ${profile.grade} Skill Plan`,
      description: `Deterministic ${totalMins} min lesson plan built from ${profile.name}'s skill list.`,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: "ASSIGNED",
      jsonPlan: JSON.stringify(plan),
    },
  });

  plan.id = createdDbPlan.id;
  return plan;
}
