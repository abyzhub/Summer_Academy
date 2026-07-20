import { callOpenAIAndLog } from "@/lib/openai";
import { getStudentDomainAnalytics } from "@/repositories/analytics.repository";
import { prisma } from "@/lib/prisma";

export interface JSONLessonPlan {
  title: string;
  description: string;
  focusDomains: string[];
  recommendedDifficulty: string;
  learningObjectives: string[];
  plannedActivities: string[];
}

export async function generateAILessonPlan(studentId: string): Promise<{ lessonPlanId: string; plan: JSONLessonPlan }> {
  // 1. Fetch student & learning engine analytics
  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) throw new Error("Student not found");

  const domainAnalytics = await getStudentDomainAnalytics(studentId);

  // Filter recommendations
  const focusDomains = domainAnalytics.filter(
    (d) => d.recommendation === "Increase difficulty" || d.recommendation === "Focus & Support" || d.recommendation === "Challenge"
  );

  const systemPrompt = `You are an expert AI Curriculum Planner for primary school education.
Your task is to analyze a student's Learning Engine analytics and recommendations to produce a structured JSON Lesson Plan.

Output format MUST be a valid JSON object matching this schema:
{
  "title": "string",
  "description": "string",
  "focusDomains": ["string"],
  "recommendedDifficulty": "string",
  "learningObjectives": ["string"],
  "plannedActivities": ["string"]
}`;

  const userPrompt = `Student Name: ${student.name}
Grade Level: ${student.grade}
Current XP: ${student.totalXP}
Current Streak: ${student.currentStreak} Days

Learning Engine Domain Analytics & Recommendations:
${domainAnalytics
  .map((d) => `- ${d.domain}: Accuracy=${d.averageAccuracy}%, Attempts=${d.attemptsCount}, Difficulty=${d.difficulty}, Rec=${d.recommendation} (${d.recReason || ""})`)
  .join("\n")}

Focus Priority Areas:
${focusDomains.map((d) => `- ${d.domain} -> ${d.recommendation}`).join("\n")}

Generate a target JSON Lesson Plan focusing on reinforcing weak areas and accelerating strong domains.`;

  // 2. Call OpenAI and log prompt/response
  const responseText = await callOpenAIAndLog({
    service: "LessonPlanner",
    studentId,
    systemPrompt,
    userPrompt,
    jsonFormat: true,
  });

  let plan: JSONLessonPlan;
  try {
    plan = JSON.parse(responseText);
  } catch {
    throw new Error("Failed to parse JSON lesson plan from OpenAI");
  }

  // 3. Save LessonPlan to database
  const createdPlan = await prisma.lessonPlan.create({
    data: {
      studentId,
      title: plan.title || `Adaptive Lesson Plan for ${student.name}`,
      description: plan.description || "AI-Generated Lesson Plan",
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: "ASSIGNED",
      jsonPlan: JSON.stringify(plan),
    },
  });

  return {
    lessonPlanId: createdPlan.id,
    plan,
  };
}
