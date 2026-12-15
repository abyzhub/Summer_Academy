/**
 * Curriculum frameworks (country / education system). Phase 1 ships the Irish Primary Curriculum;
 * more frameworks plug in here by adding their grades and a skills seed file.
 */
export const SUBJECTS = ["Maths", "Reading", "Writing", "Grammar", "Spelling", "Vocabulary", "Geography"] as const;
export type Subject = (typeof SUBJECTS)[number];

export const CUSTOM_FRAMEWORK_ID = "custom";

export interface Framework {
  id: string;
  label: string;
  country: string;
  grades: string[];
}

export const FRAMEWORKS: Framework[] = [
  {
    id: "ie-primary",
    label: "Irish Primary Curriculum",
    country: "Ireland",
    grades: ["Junior Infants", "Senior Infants", "1st Class", "2nd Class", "3rd Class", "4th Class", "5th Class", "6th Class"],
  },
];

export const DEFAULT_FRAMEWORK_ID = FRAMEWORKS[0].id;

export interface SkillSeed {
  id: string;
  subject: Subject;
  gradeLevel: string;
  sortOrder: number;
  name: string;
  description: string;
  prerequisites: string[];
  difficulty: number;
  masteryThreshold: number;
}

/** Framework for a student, matched on their curriculum label or country (defaults to the Irish curriculum). */
export function resolveFrameworkId(student: { curriculum?: string | null; country?: string | null }): string {
  const byLabel = FRAMEWORKS.find((f) => f.label === student.curriculum);
  if (byLabel) return byLabel.id;
  const byCountry = FRAMEWORKS.find((f) => f.country === student.country);
  return byCountry?.id ?? DEFAULT_FRAMEWORK_ID;
}

/** Numeric grade for pitching content: "2nd Class" -> 2, infants -> 0, unknown -> 3. */
export function gradeNumber(grade: string): number {
  if (/infant/i.test(grade)) return 0;
  const n = parseInt(grade, 10);
  return Number.isFinite(n) ? n : 3;
}

export function isSubject(value: unknown): value is Subject {
  return typeof value === "string" && (SUBJECTS as readonly string[]).includes(value);
}
