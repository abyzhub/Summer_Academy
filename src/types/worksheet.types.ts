export type QuestionType =
  | "MULTIPLE_CHOICE"
  | "FILL_IN_BLANK"
  | "PARAGRAPH_ANSWER"
  | "MATCHING"
  | "ORDERING"
  | "NUMBER_INPUT"
  | "LONG_TEXT";

export type SectionSubject =
  | "Comprehension"
  | "Grammar"
  | "Maths"
  | "Spelling"
  | "Vocabulary"
  | "Geography"
  | "Challenge Star"
  | "Super Challenge";

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface BlankItem {
  id: string;
  correctAnswer: string;
  acceptableAnswers?: string[];
  baseVerb?: string; // e.g. "swim", "run"
  hint?: string;     // e.g. "past tense"
}

export interface BaseQuestion {
  id: string;
  sectionId: string;
  type: QuestionType;
  text: string;
  points: number;
  explanation?: string;
  supportHint?: string; // Optional support text/hint
}

export interface MultipleChoiceQuestion extends BaseQuestion {
  type: "MULTIPLE_CHOICE";
  options: string[];
  correctAnswer: string;
}

export interface FillInBlankQuestion extends BaseQuestion {
  type: "FILL_IN_BLANK";
  template: string; // e.g. "The capital of Ireland is [blank1]."
  blanks: BlankItem[];
}

export interface ParagraphAnswerQuestion extends BaseQuestion {
  type: "PARAGRAPH_ANSWER";
  minWords?: number;
  placeholder?: string;
  sampleAnswer?: string;
}

export interface MatchingQuestion extends BaseQuestion {
  type: "MATCHING";
  pairs: MatchingPair[];
  rightOptions?: string[]; // Pre-shuffled right-hand choices (set when answers are stripped for the client)
}

export interface OrderingQuestion extends BaseQuestion {
  type: "ORDERING";
  items: string[]; // Shuffled items
  correctOrder: string[]; // Items in correct sequence
}

export interface NumberInputQuestion extends BaseQuestion {
  type: "NUMBER_INPUT";
  correctAnswer: number | string;
  tolerance?: number;
  unit?: string; // e.g. "cm", "%", "kg"
}

export interface LongTextQuestion extends BaseQuestion {
  type: "LONG_TEXT";
  minWords?: number;
  maxWords?: number;
  placeholder?: string;
  promptGuidance?: string[];
}

export type QuestionDefinition =
  | MultipleChoiceQuestion
  | FillInBlankQuestion
  | ParagraphAnswerQuestion
  | MatchingQuestion
  | OrderingQuestion
  | NumberInputQuestion
  | LongTextQuestion;

export interface WorksheetSection {
  id: string;
  title: string;
  subject: SectionSubject;
  description?: string;
  passage?: string; // For Comprehension passage text
  isChallenge?: boolean;
  isSuperChallenge?: boolean;
  questions: QuestionDefinition[];
}

export interface WorksheetDefinition {
  id: string;
  title: string;
  description: string;
  gradeLevel: string;
  subject: string;
  estimatedMinutes?: number;
  sections: WorksheetSection[];
}

export interface StudentAnswersMap {
  [questionId: string]: unknown; // string, string[], or object depending on type
}

export interface SectionScore {
  sectionId: string;
  title: string;
  subject: SectionSubject;
  score: number;
  totalQuestions: number;
  pointsEarned: number;
  maxPoints: number;
}
