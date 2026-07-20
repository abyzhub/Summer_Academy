import { PrismaClient } from "@prisma/client";
import summerMastery5th from "../src/data/worksheets/summer_mastery_5th.json";
import juniorExplorer2nd from "../src/data/worksheets/junior_explorer_2nd.json";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting seeding database...");

  // 1. Clean existing data
  await prisma.settings.deleteMany({});
  await prisma.theme.deleteMany({});
  await prisma.answer.deleteMany({});
  await prisma.worksheetAttempt.deleteMany({});
  await prisma.xPEvent.deleteMany({});
  await prisma.skillProgress.deleteMany({});
  await prisma.lessonPlan.deleteMany({});
  await prisma.question.deleteMany({});
  await prisma.worksheet.deleteMany({});
  await prisma.skill.deleteMany({});
  await prisma.badge.deleteMany({});
  await prisma.student.deleteMany({});

  console.log("Database cleaned.");

  // 2. Create default system settings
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

  // 3. Create default badges
  const badges = [
    { name: "First Steps", description: "Earn your first 10 XP points!", icon: "🚀", xpThreshold: 10 },
    { name: "Perfect Score", description: "Get 100% correct answers on a worksheet.", icon: "🌟", xpThreshold: 0 },
    { name: "Math Whiz", description: "Complete 3 math worksheets.", icon: "🧮", xpThreshold: 0 },
    { name: "Grammar Guardian", description: "Complete 2 English worksheets.", icon: "📚", xpThreshold: 0 },
    { name: "Knowledge Seeker", description: "Earn 100 total XP points.", icon: "🧠", xpThreshold: 100 },
    { name: "Grandmaster", description: "Earn 500 total XP points.", icon: "👑", xpThreshold: 500 },
  ];

  for (const b of badges) {
    await prisma.badge.create({ data: b });
  }

  // 4. Create default skills
  const skills = [
    { name: "Double Digit Addition", category: "Math", gradeLevel: "2nd Class" },
    { name: "Subtraction with Borrowing", category: "Math", gradeLevel: "2nd Class" },
    { name: "Reading Comprehension", category: "English", gradeLevel: "2nd Class" },
    { name: "Spelling & Vocabulary", category: "English", gradeLevel: "2nd Class" },
    { name: "Fractions & Decimals", category: "Math", gradeLevel: "5th Class" },
    { name: "Long Division & Multiplication", category: "Math", gradeLevel: "5th Class" },
    { name: "Solar System & Space", category: "Science", gradeLevel: "5th Class" },
    { name: "Reading Analysis", category: "English", gradeLevel: "5th Class" },
  ];

  const createdSkills: Record<string, any> = {};
  for (const s of skills) {
    const skill = await prisma.skill.create({ data: s });
    createdSkills[s.name] = skill;
  }

  // 5. Create Students
  const son = await prisma.student.create({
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

  const daughter = await prisma.student.create({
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

  for (const name in createdSkills) {
    const skill = createdSkills[name];
    if (skill.gradeLevel === "2nd Class") {
      await prisma.skillProgress.create({
        data: { studentId: son.id, skillId: skill.id, proficiency: 10.0 },
      });
    } else if (skill.gradeLevel === "5th Class") {
      await prisma.skillProgress.create({
        data: { studentId: daughter.id, skillId: skill.id, proficiency: 15.0 },
      });
    }
  }

  // 6. Create Worksheets with Questions from JSON definitions
  const jsonWorksheets = [summerMastery5th, juniorExplorer2nd];

  for (const jw of jsonWorksheets) {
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
            correctAnswer: String(q.correctAnswer || ""),
            points: q.points || 10,
          })),
        },
      },
    });
  }

  console.log("Multi-section JSON Worksheets seeded cleanly.");

  // 7. Create Lesson Plans
  await prisma.lessonPlan.create({
    data: {
      studentId: son.id,
      title: "Junior Explorer Quest Week 1",
      description: "Complete Junior Explorer Summer Quest",
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: "ASSIGNED",
    },
  });

  await prisma.lessonPlan.create({
    data: {
      studentId: daughter.id,
      title: "Summer Academy Mastery Quest",
      description: "Complete all 8 sections in the Summer Academy Mastery Quest",
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: "ASSIGNED",
    },
  });

  console.log("Seeding database complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
