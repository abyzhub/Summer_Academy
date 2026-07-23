import OpenAI from "openai";
import { prisma } from "@/lib/prisma";

const openaiApiKey = process.env.OPENAI_API_KEY;

export const openai = openaiApiKey
  ? new OpenAI({ apiKey: openaiApiKey })
  : null;

interface CallOpenAIOptions {
  service: "LessonPlanner" | "WorksheetGenerator" | "AnswerGrader";
  studentId?: string;
  systemPrompt: string;
  userPrompt: string;
  jsonFormat?: boolean;
  sectionId?: string;
  targetDifficulty?: number;
  curriculumTarget?: string;
  validationResult?: { isValid: boolean; errors: string[] };
}

export async function callOpenAIAndLog({
  service,
  studentId,
  systemPrompt,
  userPrompt,
  jsonFormat = false,
  sectionId,
  targetDifficulty,
  curriculumTarget,
  validationResult,
}: CallOpenAIOptions): Promise<string> {
  const selectedModel = openai ? (process.env.OPENAI_MODEL || "gpt-4o-mini") : "mock-runner";
  const fullPromptLog = `--- SYSTEM PROMPT ---\n${systemPrompt}\n\n--- USER PROMPT ---\n${userPrompt}`;
  const startTime = Date.now();

  console.log("\n=======================================================");
  console.log(`🤖 [LLM REQUEST] Service: ${service} | Model: ${selectedModel}`);
  if (sectionId) console.log(`📌 Section: ${sectionId} | Difficulty: ${targetDifficulty || 'N/A'}/10 | Target: ${curriculumTarget || 'General'}`);
  console.log("=======================================================");
  console.log("--- SYSTEM PROMPT ---");
  console.log(systemPrompt);
  console.log("\n--- USER PROMPT ---");
  console.log(userPrompt);
  console.log("=======================================================\n");

  let responseText = "";
  let tokensUsed = 0;

  if (openai) {
    try {
      const response = await openai.chat.completions.create({
        model: selectedModel,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: jsonFormat ? { type: "json_object" } : undefined,
        temperature: 0.7,
      });

      responseText = response.choices[0]?.message?.content || "";
      tokensUsed = response.usage?.total_tokens || 0;
    } catch (err) {
      console.error(`OpenAI API error in ${service}:`, err);
      throw err;
    }
  } else {
    // Deterministic mock fallback when OPENAI_API_KEY is not configured
    console.log("⚠️ OPENAI_API_KEY not configured. Falling back to mock runner response.");
    responseText = generateMockResponse(service);
    tokensUsed = 150;
  }

  const generationTimeMs = Date.now() - startTime;
  const statusStr = validationResult ? (validationResult.isValid ? "PASSED ✅" : `FAILED ❌ (${validationResult.errors.join("; ")})`) : "N/A";

  console.log("\n=======================================================");
  console.log(`✨ [LLM RESPONSE] Service: ${service} | Tokens: ${tokensUsed} | Time: ${generationTimeMs}ms | Validation: ${statusStr}`);
  console.log("=======================================================");
  console.log(responseText);
  console.log("=======================================================\n");

  // Store prompt and response in AILog table
  await prisma.aILog.create({
    data: {
      service,
      studentId: studentId || null,
      prompt: fullPromptLog,
      response: responseText,
      tokensUsed,
      model: selectedModel,
    },
  });

  return responseText;
}

function generateMockResponse(service: string): string {
  if (service === "LessonPlanner") {
    return JSON.stringify({
      title: "Adaptive Weekly Learning Plan",
      description: "Customized lesson plan targeting weak domains and accelerating high-performance areas.",
      focusDomains: ["Grammar", "Fractions", "Geography"],
      recommendedDifficulty: "Advanced",
      learningObjectives: [
        "Master double-digit fraction addition and decimal conversion",
        "Reinforce verb-subject agreement and sentence syntax",
        "Expand geographical knowledge of European capitals and landforms",
      ],
      plannedActivities: [
        "20-min interactive grammar & punctuation drill",
        "Fraction simplification and decimal conversion exercises",
        "Super challenge writing prompt on rainy cities",
      ],
    });
  }

  if (service === "WorksheetGenerator") {
    return JSON.stringify({
      title: "AI Adaptive Quest: Grammar & Math Mastery",
      description: "Custom AI-generated worksheet tailored to your current learning plan.",
      gradeLevel: "5th Class",
      subject: "Mixed",
      htmlContent: `<div class="p-6 rounded-2xl border border-primary/20 bg-card space-y-4">
        <h3 class="text-xl font-bold text-primary">Interactive AI Quest</h3>
        <p class="text-sm text-muted-foreground">Complete the interactive sections below to earn XP and level up!</p>
      </div>`,
      sections: [
        {
          id: "ai_sec_grammar",
          title: "1. AI Grammar Focus",
          subject: "Grammar",
          questions: [
            {
              id: "ai_q_1",
              sectionId: "ai_sec_grammar",
              type: "FILL_IN_BLANK",
              text: "Complete the sentence with the correct verb form:",
              template: "The team [blank1] diligently before winning the championship.",
              blanks: [{ id: "blank1", correctAnswer: "trained", acceptableAnswers: ["trained", "worked"] }],
              points: 15,
            },
          ],
        },
        {
          id: "ai_sec_writing",
          title: "2. Subjective Writing Challenge",
          subject: "Super Challenge",
          isSuperChallenge: true,
          questions: [
            {
              id: "ai_q_2",
              sectionId: "ai_sec_writing",
              type: "LONG_TEXT",
              text: "Explain how solar panels turn sunlight into electricity in 3-4 clear sentences.",
              minWords: 20,
              placeholder: "Solar panels convert light...",
              points: 25,
            },
          ],
        },
      ],
      answerKey: {
        ai_q_1: "trained",
        ai_q_2: "Photovoltaic cells absorb photons from sunlight, creating an electrical current that flows into usable power.",
      },
      rubric: {
        ai_q_2: {
          minWords: 20,
          requiredConcepts: ["photovoltaic", "sunlight", "electricity"],
          maxPoints: 25,
        },
      },
      explanation: {
        ai_q_1: "Past tense verb 'trained' correctly agrees with the timeframe.",
        ai_q_2: "Full score requires mentioning energy conversion from sunlight to electric current.",
      },
    });
  }

  if (service === "AnswerGrader") {
    return JSON.stringify({
      subjectiveResults: [
        {
          questionId: "ai_q_2",
          isCorrect: true,
          pointsEarned: 25,
          feedback: "Great job! You explained how sunlight converts into electricity clearly with accurate key concepts.",
        },
      ],
    });
  }

  return JSON.stringify({ status: "OK" });
}
