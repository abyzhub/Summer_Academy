import { prisma } from "@/lib/prisma";

export interface ExpandedStudentProfile {
  id: string;
  name: string;
  grade: string;
  country: string;
  curriculum: string;
  nativeLanguage: string;
  englishProficiency: string;
  parentTeachingPreference: string;
  preferredThemes: string[];
  currentStrengths: string[];
  currentWeaknesses: string[];
  difficultyPreference: string;
  currentProgression: string;
  completedConcepts: string[];
  conceptsNotYetIntroduced: string[];
  totalXP: number;
  currentStreak: number;
}

/**
 * Fetches expanded student profile from DB with parsed arrays and defaults.
 */
export async function getExpandedStudentProfile(studentId: string): Promise<ExpandedStudentProfile> {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { skills: { where: { status: "MASTERED" }, include: { skill: true } } },
  });
  if (!student) throw new Error(`Student not found: ${studentId}`);
  const masteredSkillNames = student.skills.map((s) => s.skill.name);

  const parseJsonArray = (val: string, fallback: string[]): string[] => {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  };

  return {
    id: student.id,
    name: student.name,
    grade: student.grade,
    country: student.country || "Ireland",
    curriculum: student.curriculum || "Irish Primary Curriculum",
    nativeLanguage: student.nativeLanguage || "English",
    englishProficiency: student.englishProficiency || "Native",
    parentTeachingPreference: student.parentTeachingPreference || "High rigor with non-fiction stories and creative challenges",
    preferredThemes: parseJsonArray(student.preferredThemes, ["Space Exploration", "Ancient History", "Ocean & Wildlife"]),
    currentStrengths: parseJsonArray(student.currentStrengths, ["Reading Comprehension", "Vocabulary"]),
    currentWeaknesses: parseJsonArray(student.currentWeaknesses, ["Long Division", "Punctuation"]),
    difficultyPreference: student.difficultyPreference || "One notch above school grade level",
    currentProgression: student.currentProgression || "Grade 5 Standard Mastery & Acceleration",
    // Skills mastered in the app are the reliable record; the profile field is a fallback for new students
    completedConcepts: masteredSkillNames.length > 0 ? masteredSkillNames : parseJsonArray(student.completedConcepts, []),
    conceptsNotYetIntroduced: parseJsonArray(student.conceptsNotYetIntroduced, ["Calculus", "Subjunctive Mood", "Organic Chemistry"]),
    totalXP: student.totalXP,
    currentStreak: student.currentStreak,
  };
}

/**
 * Formats expanded student profile into a clean markdown block for AI prompts.
 */
export function formatStudentProfileForPrompt(profile: ExpandedStudentProfile): string {
  return `
======================================================
EXPANDED STUDENT PROFILE CONTEXT:
======================================================
- Student Name: ${profile.name}
- Grade Level: ${profile.grade}
- Country: ${profile.country}
- Curriculum: ${profile.curriculum}
- Native Language: ${profile.nativeLanguage}
- English Proficiency: ${profile.englishProficiency}
- Parent Teaching Preference: ${profile.parentTeachingPreference}
- Preferred Themes: ${profile.preferredThemes.join(", ")}
- Current Strengths: ${profile.currentStrengths.join(", ")}
- Current Weaknesses: ${profile.currentWeaknesses.join(", ")}
- Difficulty Preference: ${profile.difficultyPreference}
- Current Progression: ${profile.currentProgression}
- Completed Concepts: ${profile.completedConcepts.join(", ")}
- Concepts Not Yet Introduced: ${profile.conceptsNotYetIntroduced.join(", ")}
======================================================`;
}
