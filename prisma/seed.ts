import { PrismaClient } from "@prisma/client";
import summerMastery5th from "../src/data/worksheets/summer_mastery_5th.json";
import juniorExplorer2nd from "../src/data/worksheets/junior_explorer_2nd.json";
import { IE_PRIMARY_SKILLS } from "../src/data/curriculum/ie-primary";
import { syncBaselineSkills } from "../src/repositories/student-skill.repository";

const prisma = new PrismaClient();

async function main() {
  console.log("Checking database seed status...");

  // 1. Create default system settings if missing
  const existingSettings = await prisma.settings.findUnique({ where: { id: "singleton" } });
  if (!existingSettings) {
    await prisma.settings.create({
      data: {
        id: "singleton",
        parentPin: "1234",
        systemName: "Dad's Summer Academy",
        systemTheme: "system",
        volumeEnabled: true,
        localNetworkAccess: true,
      },
    });
  }

  // 2. Create default badges if missing
  const badges = [
    { name: "First Steps", description: "Earn your first 10 XP points!", icon: "🚀", xpThreshold: 10 },
    { name: "Perfect Score", description: "Get 100% correct answers on a worksheet.", icon: "🌟", xpThreshold: 0 },
    { name: "Math Whiz", description: "Complete 3 math worksheets.", icon: "🧮", xpThreshold: 0 },
    { name: "Grammar Guardian", description: "Complete 2 English worksheets.", icon: "📚", xpThreshold: 0 },
    { name: "Knowledge Seeker", description: "Earn 100 total XP points.", icon: "🧠", xpThreshold: 100 },
    { name: "Grandmaster", description: "Earn 500 total XP points.", icon: "👑", xpThreshold: 500 },
  ];

  for (const b of badges) {
    await prisma.badge.upsert({
      where: { name: b.name },
      update: {},
      create: b,
    });
  }

  // 3. Skill library: curriculum framework baselines (kept in sync with the seed files)
  for (const skill of IE_PRIMARY_SKILLS) {
    const data = {
      framework: "ie-primary",
      gradeLevel: skill.gradeLevel,
      subject: skill.subject,
      name: skill.name,
      description: skill.description,
      sortOrder: skill.sortOrder,
      prerequisites: JSON.stringify(skill.prerequisites),
      difficulty: skill.difficulty,
      masteryThreshold: skill.masteryThreshold,
      source: "STANDARD",
    };
    await prisma.skill.upsert({ where: { id: skill.id }, update: data, create: { id: skill.id, ...data } });
  }

  // 4. Create default Students ONLY if none exist
  const existingStudents = await prisma.student.findMany();
  if (existingStudents.length === 0 && process.env.SEED_DEFAULT_STUDENTS === "false") {
    console.log("SEED_DEFAULT_STUDENTS=false: skipping default students (the parent adds their own).");
  } else if (existingStudents.length === 0) {
    console.log("No existing students found. Creating default student profiles...");
    
    await prisma.student.create({
      data: {
        name: "Dr. Dang",
        grade: "2nd Class",
        totalXP: 0,
        theme: {
          create: {
            primaryColor: "blue",
            isDark: false,
            fontPreference: "Inter",
          },
        },
      },
    });

    await prisma.student.create({
      data: {
        name: "Jiggly Poo",
        grade: "5th Class",
        totalXP: 0,
        theme: {
          create: {
            primaryColor: "violet",
            isDark: false,
            fontPreference: "Outfit",
          },
        },
      },
    });
  } else {
    console.log(`Preserving ${existingStudents.length} existing student profiles and XP totals.`);
  }

  // 5. Create Worksheets with Questions from JSON definitions if missing
  const jsonWorksheets = [summerMastery5th, juniorExplorer2nd];

  for (const jw of jsonWorksheets) {
    const existingWs = await prisma.worksheet.findUnique({ where: { id: jw.id } });
    if (!existingWs) {
      const allQuestions = jw.sections.flatMap((sec: any) => sec.questions as any[]);

      await prisma.worksheet.create({
        data: {
          id: jw.id,
          title: jw.title,
          description: jw.description,
          gradeLevel: jw.gradeLevel,
          subject: jw.subject,
          questions: {
            create: allQuestions.map((q: any) => ({
              id: q.id,
              text: q.text,
              type: q.type,
              options: JSON.stringify(q.options || q.pairs || q.items || []),
              correctAnswer: String(q.correctAnswer ?? ""),
              points: q.points || 10,
            })),
          },
        },
      });
    }
  }

  // 6. Every child starts from their grade's baseline skills
  for (const student of await prisma.student.findMany({ select: { id: true } })) {
    await syncBaselineSkills(prisma, student.id);
  }

  console.log("Database seed check complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
