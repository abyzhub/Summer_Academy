import { prisma } from "@/lib/prisma";

export async function getStudents() {
  return prisma.student.findMany({
    include: {
      theme: true,
      badges: true,
      attempts: {
        select: {
          worksheetId: true,
        },
      },
      skillProgress: {
        include: {
          skill: true,
        },
      },
    },
  });
}

export async function getStudentById(id: string) {
  return prisma.student.findUnique({
    where: { id },
    include: {
      theme: true,
      badges: true,
      attempts: {
        include: {
          worksheet: true,
        },
        orderBy: {
          completedAt: "desc",
        },
      },
      lessonPlans: {
        orderBy: {
          startDate: "desc",
        },
      },
      skillProgress: {
        include: {
          skill: true,
        },
      },
      xpEvents: {
        orderBy: {
          createdAt: "desc",
        },
        take: 10,
      },
    },
  });
}

/** Updates the nickname, and the grade only when one is given (renaming must never reset the grade). */
export async function updateStudentProfile(studentId: string, name: string, grade?: string) {
  return prisma.student.update({
    where: { id: studentId },
    data: {
      name: name.trim(),
      ...(grade ? { grade: grade.trim() } : {}),
    },
    include: {
      theme: true,
      badges: true,
    },
  });
}

export async function updateStudentName(studentId: string, name: string) {
  return prisma.student.update({
    where: { id: studentId },
    data: { name },
  });
}

export class StudentLimitError extends Error {}

export async function createStudent(name: string, grade: string) {
  // Count and create in one serializable transaction so two concurrent requests can't both pass the limit
  return prisma.$transaction(async (tx) => {
    const existingCount = await tx.student.count();
    if (existingCount >= 2) {
      throw new StudentLimitError("Maximum of 2 kids profiles allowed.");
    }

    return tx.student.create({
      data: {
        name: name.trim(),
        grade: grade.trim(),
        totalXP: 0,
        theme: {
          create: {
            primaryColor: existingCount === 0 ? "blue" : "violet",
            isDark: false,
            fontPreference: "Inter",
          },
        },
      },
      include: {
        theme: true,
        badges: true,
      },
    });
  }, { isolationLevel: "Serializable" });
}

export async function updateStudentXP(studentId: string, amount: number, description: string) {
  return prisma.$transaction(async (tx) => {
    const student = await tx.student.findUnique({
      where: { id: studentId },
      include: { badges: true },
    });

    if (!student) throw new Error("Student not found");

    const newXP = student.totalXP + amount;

    // Log XP event
    await tx.xPEvent.create({
      data: {
        studentId,
        amount,
        description,
      },
    });

    // Find auto-unlock badges by XP threshold not already unlocked
    const eligibleBadges = await tx.badge.findMany({
      where: {
        xpThreshold: {
          gt: 0,
          lte: newXP,
        },
        id: {
          notIn: student.badges.map((b) => b.id),
        },
      },
    });

    // Update student XP and connect new badges
    return tx.student.update({
      where: { id: studentId },
      data: {
        totalXP: newXP,
        badges: {
          connect: eligibleBadges.map((b) => ({ id: b.id })),
        },
      },
      include: {
        theme: true,
        badges: true,
      },
    });
  });
}

export async function updateStudentTheme(
  studentId: string,
  primaryColor: string,
  isDark: boolean,
  fontPreference: string
) {
  return prisma.theme.upsert({
    where: { studentId },
    update: {
      primaryColor,
      isDark,
      fontPreference,
    },
    create: {
      studentId,
      primaryColor,
      isDark,
      fontPreference,
    },
  });
}
