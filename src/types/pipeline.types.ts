import { QuestionType } from "./worksheet.types";

export interface LessonPlanSection {
  id: string;
  title: string;
  subject: string;
  difficulty: number; // 1-10 rating
  estimatedMinutes: number;
  skills: string[];
  questionTypes: QuestionType[];
  questionCount: number;
  constraints: string[]; // e.g. ["passive voice", "subjunctive", "calculus"]
  teachingNotes: string[];
  knowledgeGoals: string[];
  requiresPassage?: boolean;
  isChallenge?: boolean;
  isSuperChallenge?: boolean;
  curriculumSkillId?: string; // CurriculumMap skill this section teaches; marked completed once mastered
  retryFeedback?: string[]; // Validation errors from the previous attempt, fed back to the AI on retry
}

export interface LessonPlan {
  id?: string;
  studentId: string;
  studentName: string;
  studentGrade: string;
  theme: string;
  targetDuration: string; // e.g. "30-45 minutes"
  overallDifficulty: number; // 1-10 rating
  sections: LessonPlanSection[];
  createdAt?: Date;
}

// Backward compatibility alias
export type DeterministicLessonPlan = LessonPlan;
export type SectionSpec = LessonPlanSection;
