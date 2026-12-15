import OpenAI from "openai";
import { prisma } from "@/lib/prisma";
import type { LessonPlanSection } from "@/types/pipeline.types";

const openaiApiKey = process.env.OPENAI_API_KEY;

export const openai = openaiApiKey
  ? new OpenAI({ apiKey: openaiApiKey })
  : null;

interface CallOpenAIOptions {
  service: "LessonPlanner" | "WorksheetGenerator" | "AnswerGrader" | "SkillNormalizer" | "PaperReader";
  /** Images (data: URLs) sent with the user prompt for vision-capable models; never logged or stored */
  images?: string[];
  /** Offline response to use when no API key is configured (overrides the built-in mocks) */
  mockResponse?: string;
  studentId?: string;
  systemPrompt: string;
  userPrompt: string;
  jsonFormat?: boolean;
  sectionId?: string;
  targetDifficulty?: number;
  curriculumTarget?: string;
  validationResult?: { isValid: boolean; errors: string[] };
  /** Section spec used to build a valid offline mock response when no API key is configured */
  mockSection?: LessonPlanSection;
}

function supportsTemperature(model: string): boolean {
  return !/^(gpt-5|o\d)/i.test(model);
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
  mockSection,
  mockResponse,
  images = [],
}: CallOpenAIOptions): Promise<string> {
  const selectedModel = openai ? (process.env.OPENAI_MODEL || "gpt-4o-mini") : "mock-runner";
  const imageNote = images.length > 0 ? `\n[${images.length} image(s) attached, not stored]` : "";
  const fullPromptLog = `--- SYSTEM PROMPT ---\n${systemPrompt}\n\n--- USER PROMPT ---\n${userPrompt}${imageNote}`;
  const startTime = Date.now();

  console.log("\n=======================================================");
  console.log(`🤖 [LLM REQUEST] Service: ${service} | Model: ${selectedModel}`);
  if (sectionId) console.log(`📌 Section: ${sectionId} | Difficulty: ${targetDifficulty || 'N/A'}/10 | Target: ${curriculumTarget || 'General'}`);
  console.log("=======================================================");
  console.log("--- SYSTEM PROMPT ---");
  console.log(systemPrompt);
  console.log("\n--- USER PROMPT ---");
  console.log(userPrompt + imageNote);
  console.log("=======================================================\n");

  let responseText = "";
  let tokensUsed = 0;

  if (openai) {
    try {
      const response = await openai.chat.completions.create({
        model: selectedModel,
        messages: [
          { role: "system", content: systemPrompt },
          images.length > 0
            ? {
                role: "user",
                content: [
                  { type: "text", text: userPrompt },
                  ...images.map((url) => ({ type: "image_url" as const, image_url: { url, detail: "high" as const } })),
                ],
              }
            : { role: "user", content: userPrompt },
        ],
        response_format: jsonFormat ? { type: "json_object" } : undefined,
        // Lower temperature for content that must be correct; graders should be consistent.
        // Reasoning models (gpt-5*, o-series) reject custom temperatures, so omit it for them.
        ...(supportsTemperature(selectedModel)
          ? { temperature: service === "AnswerGrader" || service === "PaperReader" ? 0.2 : service === "WorksheetGenerator" ? 0.4 : 0.7 }
          : {}),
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
    responseText = mockResponse ?? (mockSection ? generateMockSectionResponse(mockSection) : generateMockResponse(service));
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

/** Builds a valid, gradable offline section that respects the section's allowed types, count and passage rules. */
function generateMockSectionResponse(sec: LessonPlanSection): string {
  const questions: Array<Record<string, unknown>> = [];
  const answerKey: Record<string, unknown> = {};
  const explanation: Record<string, string> = {};
  const rubric: Record<string, unknown> = {};

  for (let i = 0; i < Math.max(1, sec.questionCount); i++) {
    const type = sec.questionTypes[i % sec.questionTypes.length] || "MULTIPLE_CHOICE";
    const id = `${sec.id}_q${i + 1}`;
    const base = { id, sectionId: sec.id, type, points: 10 };
    const n = i + 2;

    switch (type) {
      case "MULTIPLE_CHOICE":
        if (/math/i.test(sec.subject)) {
          questions.push({ ...base, text: `Practice ${i + 1}: What is ${n * 7} + ${n * 3}?`, options: [String(n * 10 - 1), String(n * 10), String(n * 10 + 1), String(n * 11)], correctAnswer: String(n * 10), solutionExpression: `${n * 7} + ${n * 3}` });
          answerKey[id] = String(n * 10);
          explanation[id] = `${n * 7} + ${n * 3} = ${n * 10}.`;
          break;
        }
        questions.push({ ...base, text: `Practice ${i + 1}: Which word is a noun?`, options: ["quickly", "garden", "bright", "run"], correctAnswer: "garden" });
        answerKey[id] = "garden";
        explanation[id] = "A noun names a person, place or thing. 'Garden' is a place.";
        break;
      case "FILL_IN_BLANK":
        questions.push({ ...base, text: `Practice ${i + 1}: Complete the sentence.`, template: "Yesterday the children [blank1] to the beach.", blanks: [{ id: "blank1", correctAnswer: "went", acceptableAnswers: ["walked", "ran"], hint: "past tense of 'go'" }] });
        answerKey[id] = "went";
        explanation[id] = "'Yesterday' tells us to use the past tense.";
        break;
      case "NUMBER_INPUT":
        questions.push({ ...base, text: `Practice ${i + 1}: A box holds ${n} rows of 6 shells. How many shells are there?`, correctAnswer: n * 6, solutionExpression: `${n} * 6` });
        answerKey[id] = n * 6;
        explanation[id] = `${n} × 6 = ${n * 6}.`;
        break;
      case "MATCHING":
        questions.push({ ...base, text: `Practice ${i + 1}: Match each word to its meaning.`, pairs: [
          { id: "pair_1", left: "Enormous", right: "Very big" },
          { id: "pair_2", left: "Tiny", right: "Very small" },
          { id: "pair_3", left: "Rapid", right: "Very fast" },
        ] });
        explanation[id] = "Enormous = very big, tiny = very small, rapid = very fast.";
        break;
      case "ORDERING":
        questions.push({ ...base, text: `Practice ${i + 1}: Put the numbers in order from smallest to largest.`, items: ["3", "8", "15", "21"], correctOrder: ["3", "8", "15", "21"] });
        explanation[id] = "Compare place values to order the numbers.";
        break;
      case "PARAGRAPH_ANSWER":
        questions.push({ ...base, text: `Practice ${i + 1}: In two sentences, describe your favourite summer day.`, minWords: 10 });
        rubric[id] = { minWords: 10, maxPoints: 10 };
        break;
      case "LONG_TEXT":
        questions.push({ ...base, points: 25, text: `Practice ${i + 1}: Write a short story about a summer adventure.`, minWords: 40 });
        rubric[id] = { minWords: 40, maxPoints: 25 };
        break;
    }
  }

  const passage = sec.requiresPassage || /reading|comprehension/i.test(sec.subject)
    ? "The lighthouse stood at the very edge of the rocky headland, its white tower striped with a single band of red. " +
      "For more than a hundred years it had warned ships away from the dangerous rocks hidden beneath the waves. " +
      "Every evening, the keeper climbed the one hundred and twelve steps to the lamp room, polished the great glass lens, " +
      "and lit the lamp so that its beam would sweep across the dark water. On stormy nights the keeper stayed awake until dawn, " +
      "watching for ships in trouble and listening to the wind howl around the tower. Today the light works automatically, " +
      "but visitors still climb the steps to enjoy the view and to imagine what life was like for the keepers who lived there."
    : "";

  return JSON.stringify({
    sectionId: sec.id,
    title: sec.title,
    subject: sec.subject,
    instructions: "Offline practice content (no OpenAI API key configured).",
    passage,
    questions,
    answerKey,
    rubric,
    explanation,
  });
}
