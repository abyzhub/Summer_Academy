import { LessonPlan, LessonPlanSection } from "@/types/pipeline.types";

/**
 * Pure TypeScript Section Planner.
 * Extracts structured LessonPlanSection specs directly from the code-generated LessonPlan.
 */
export function buildSectionSpecs(plan: LessonPlan): LessonPlanSection[] {
  return plan.sections;
}
