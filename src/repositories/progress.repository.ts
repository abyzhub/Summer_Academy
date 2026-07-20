import { prisma } from "@/lib/prisma";

export async function createLessonPlan(data: {
  studentId: string;
  title: string;
  description?: string;
  startDate: Date;
  endDate: Date;
  status?: string;
}) {
  return prisma.lessonPlan.create({
    data: {
      studentId: data.studentId,
      title: data.title,
      description: data.description,
      startDate: data.startDate,
      endDate: data.endDate,
      status: data.status || "ASSIGNED",
    },
  });
}

export async function updateLessonPlanStatus(id: string, status: string) {
  return prisma.lessonPlan.update({
    where: { id },
    data: { status },
  });
}

export async function deleteLessonPlan(id: string) {
  return prisma.lessonPlan.delete({
    where: { id },
  });
}

export async function getSkills() {
  return prisma.skill.findMany({
    orderBy: {
      gradeLevel: "asc",
    },
  });
}

export async function updateSkillProgress(
  studentId: string,
  skillId: string,
  proficiency: number
) {
  const existing = await prisma.skillProgress.findUnique({
    where: {
      studentId_skillId: {
        studentId,
        skillId,
      },
    },
  });

  if (existing) {
    return prisma.skillProgress.update({
      where: { id: existing.id },
      data: { proficiency },
    });
  }

  return prisma.skillProgress.create({
    data: {
      studentId,
      skillId,
      proficiency,
    },
  });
}
