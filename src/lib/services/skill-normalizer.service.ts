import { callOpenAIAndLog } from "@/lib/openai";
import { SUBJECTS, Subject, gradeNumber, isSubject } from "@/lib/curriculum/frameworks";

export interface NormalizedSkillDraft {
  name: string;
  subject: Subject;
  description: string;
  difficulty: number;
  masteryThreshold: number;
  suggestedPrerequisites: string[];
  exampleQuestion: string;
}

const SUBJECT_KEYWORDS: Array<[Subject, RegExp]> = [
  ["Maths", /\b(multipl|times|divi|add|subtract|fraction|decimal|number|count|money|time|clock|shape|measure|math|sum|percent)/i],
  ["Spelling", /\bspell/i],
  ["Grammar", /\b(grammar|verb|noun|adjective|adverb|tense|punctuation|comma|pronoun)/i],
  ["Vocabulary", /\b(vocab|synonym|antonym|opposite|definition|word meaning)/i],
  ["Reading", /\b(read|comprehension|inference|passage)/i],
  ["Writing", /\b(writ|essay|paragraph|recount)/i],
  ["Geography", /\b(geograph|map|country|countries|continent|river|weather|climate|capital)/i],
];

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

function toTitleCase(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/^./, (c) => c.toUpperCase());
}

/** Deterministic draft used offline (no API key) and as a safety net for malformed AI output. */
function fallbackDraft(text: string, grade: string, subjectHint?: Subject): NormalizedSkillDraft {
  const subject = subjectHint ?? SUBJECT_KEYWORDS.find(([, re]) => re.test(text))?.[0] ?? "Maths";
  return {
    name: toTitleCase(text).slice(0, 80),
    subject,
    description: `Practice: ${text.trim()}.`,
    difficulty: Math.min(10, Math.max(1, gradeNumber(grade) + 1)),
    masteryThreshold: 80,
    suggestedPrerequisites: [],
    exampleQuestion: "",
  };
}

/**
 * Turns a parent's free-text request (e.g. "simple 2-digit multiplication") into a structured skill
 * pitched at the child's grade. The parent reviews the draft before it is saved.
 */
export async function normalizeSkillRequest(options: {
  studentId: string;
  text: string;
  grade: string;
  curriculum: string;
  subjectHint?: Subject;
}): Promise<NormalizedSkillDraft> {
  const { studentId, text, grade, curriculum, subjectHint } = options;
  const fallback = fallbackDraft(text, grade, subjectHint);

  const systemPrompt = `You are a primary school curriculum designer.
A parent wants their child to practise a skill. Turn the request into ONE clear, teachable skill for a ${grade} child (${curriculum}).

Rules:
- "name": short skill title (max 8 words), e.g. "2-digit × 1-digit Multiplication".
- "subject": exactly one of ${JSON.stringify(SUBJECTS)}.
- "description": one sentence saying exactly what the child should be able to do, pitched at a ${grade} child (keep numbers and vocabulary age-appropriate).
- "difficulty": 1-10 for this child's age.
- "masteryThreshold": accuracy % needed to call it mastered (70-90).
- "suggestedPrerequisites": up to 3 short names of skills the child should already know.
- "exampleQuestion": one example question a child would see.

Return JSON: {"name":"","subject":"","description":"","difficulty":0,"masteryThreshold":0,"suggestedPrerequisites":[],"exampleQuestion":""}`;

  try {
    const response = await callOpenAIAndLog({
      service: "SkillNormalizer",
      studentId,
      systemPrompt,
      userPrompt: `Parent request: "${text}"${subjectHint ? `\nSubject chosen by parent: ${subjectHint}` : ""}`,
      jsonFormat: true,
      mockResponse: JSON.stringify(fallback),
    });
    const raw = JSON.parse(response) as Record<string, unknown>;
    return {
      name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 80) : fallback.name,
      subject: subjectHint ?? (isSubject(raw.subject) ? raw.subject : fallback.subject),
      description:
        typeof raw.description === "string" && raw.description.trim() ? raw.description.trim().slice(0, 300) : fallback.description,
      difficulty: clamp(raw.difficulty, 1, 10, fallback.difficulty),
      masteryThreshold: clamp(raw.masteryThreshold, 60, 95, 80),
      suggestedPrerequisites: Array.isArray(raw.suggestedPrerequisites)
        ? raw.suggestedPrerequisites.map(String).filter(Boolean).slice(0, 3)
        : [],
      exampleQuestion: typeof raw.exampleQuestion === "string" ? raw.exampleQuestion.slice(0, 200) : "",
    };
  } catch (err) {
    console.error("Skill normalization failed; using a basic draft.", err);
    return fallback;
  }
}
