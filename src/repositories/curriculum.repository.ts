import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  findCurriculumSkillByName,
  getCurriculumSkillById,
  getNextSkillToTeach,
  CurriculumSkill,
} from "@/lib/curriculum/CurriculumMap";
import { WorksheetDefinition } from "@/types/worksheet.types";

// Mastery is judged on the most recent answers for a skill and needs a minimum sample,
// so a single short section can't prove (or disprove) mastery on its own
export const MASTERY_WINDOW = 8;
export const MIN_QUESTIONS_FOR_MASTERY = 4;

const CURRICULUM_DOMAINS = ["Grammar", "Vocabulary", "Maths", "Reading", "Geography", "Writing"];

/** The curriculum skill a worksheet section teaches: explicit id, else the skill name in an AI section title. */
function resolveSectionSkill(sec: WorksheetDefinition["sections"][number]): CurriculumSkill | undefined {
  const skillId = (sec as { curriculumSkillId?: string }).curriculumSkillId;
  if (skillId) return getCurriculumSkillById(skillId);
  const titleMatch = sec.title.match(/^\d+\.\s*[^:]+:\s*(.+)$/);
  return titleMatch ? findCurriculumSkillByName(titleMatch[1]) : undefined;
}

/**
 * Adds an attempt's question outcomes to each targeted skill's rolling window and returns the
 * updated list of completed concept ids (newly mastered skills appended).
 */
export async function recordCurriculumProgress(
  tx: Prisma.TransactionClient,
  studentId: string,
  definition: WorksheetDefinition,
  questionResults: Record<string, { isCorrect: boolean }>,
  completedConcepts: string[]
): Promise<string[]> {
  const completed = new Set(completedConcepts);

  for (const sec of definition.sections) {
    const skill = resolveSectionSkill(sec);
    if (!skill || sec.questions.length === 0) continue;

    const outcomes = sec.questions.map((q) => (questionResults[q.id]?.isCorrect ? "1" : "0")).join("");
    const correctCount = outcomes.split("").filter((r) => r === "1").length;

    const existing = await tx.curriculumProgress.findUnique({
      where: { studentId_skillId: { studentId, skillId: skill.id } },
    });
    const recentResults = ((existing?.recentResults || "") + outcomes).slice(-MASTERY_WINDOW);
    const recentPct = (recentResults.split("").filter((r) => r === "1").length / recentResults.length) * 100;
    const mastered =
      !!existing?.mastered ||
      (recentResults.length >= MIN_QUESTIONS_FOR_MASTERY && recentPct >= skill.estimatedMasteryThreshold);

    await tx.curriculumProgress.upsert({
      where: { studentId_skillId: { studentId, skillId: skill.id } },
      update: {
        questionsAttempted: { increment: outcomes.length },
        questionsCorrect: { increment: correctCount },
        recentResults,
        mastered,
        ...(mastered && !existing?.mastered ? { masteredAt: new Date() } : {}),
      },
      create: {
        studentId,
        skillId: skill.id,
        questionsAttempted: outcomes.length,
        questionsCorrect: correctCount,
        recentResults,
        mastered,
        masteredAt: mastered ? new Date() : null,
      },
    });

    if (mastered) completed.add(skill.id);
  }

  return [...completed];
}

export interface CurriculumDomainStatus {
  domain: string;
  skillName: string;
  skillId: string;
  isTracked: boolean; // false for grade fallback skills that aren't in the curriculum map
  threshold: number;
  recentCorrect: number;
  recentTotal: number;
  minQuestions: number;
  masteredCount: number;
}

/** Per-domain view of what the planner will teach next and how close the child is to mastering it. */
export async function getCurriculumStatus(studentId: string, grade: string, completedConcepts: string[]): Promise<CurriculumDomainStatus[]> {
  const progress = await prisma.curriculumProgress.findMany({ where: { studentId } });
  const progressBySkill = new Map(progress.map((p) => [p.skillId, p]));

  return CURRICULUM_DOMAINS.map((domain) => {
    const skill = getNextSkillToTeach(domain, completedConcepts, grade);
    const p = progressBySkill.get(skill.id);
    const recent = p?.recentResults || "";
    return {
      domain,
      skillName: skill.name,
      skillId: skill.id,
      isTracked: !!getCurriculumSkillById(skill.id),
      threshold: skill.estimatedMasteryThreshold,
      recentCorrect: recent.split("").filter((r) => r === "1").length,
      recentTotal: recent.length,
      minQuestions: MIN_QUESTIONS_FOR_MASTERY,
      masteredCount: progress.filter((pr) => pr.mastered && getCurriculumSkillById(pr.skillId)?.domain === domain).length,
    };
  });
}
