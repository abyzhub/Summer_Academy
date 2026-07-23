/* eslint-disable @typescript-eslint/no-explicit-any */
export function resolveTemplateBlanks(template: string, q: any): string {
  const type = (q.type as string) || "MULTIPLE_CHOICE";
  const blanks = (q.blanks as Array<Record<string, unknown>>) || [];

  if (type === "FILL_IN_BLANK" || type === "NUMBER_INPUT") {
    return template.replace(/\[blank\d*\]/gi, "_____").trim();
  }

  const isSpellingChoice =
    type === "MULTIPLE_CHOICE" &&
    (template.toLowerCase().includes("spelling") || template.toLowerCase().includes("correct spelling"));

  if (isSpellingChoice) {
    return template.replace(/:\s*\[blank\d*\]/gi, ":").replace(/\[blank\d*\]/gi, "").trim();
  }

  let resolved = template;

  if (Array.isArray(blanks) && blanks.length > 0) {
    blanks.forEach((b: Record<string, unknown>, idx: number) => {
      const tagRegex = new RegExp(`\\[blank${idx + 1}\\]|\\[blank\\]`, "gi");
      // ONLY replace if b.word or b.term is a vocabulary term (NOT the secret correctAnswer)
      const targetVal = (b.word as string) || (b.term as string) || (b.target as string) || null;

      if (targetVal && typeof targetVal === "string" && targetVal.trim().length > 0 && targetVal !== b.correctAnswer) {
        resolved = resolved.replace(tagRegex, targetVal.trim());
      } else {
        resolved = resolved.replace(tagRegex, "_____");
      }
    });
  }

  if (/\[blank\d*\]/i.test(resolved)) {
    resolved = resolved.replace(/\[blank\d*\]/gi, "_____");
  }

  return resolved.trim();
}

export function sanitizeQuestionTextFromAnswerLeak(text: string, q: any): string {
  if (!text) return text;
  let sanitized = text;

  if (/\[blank\d*\]/i.test(sanitized)) {
    sanitized = resolveTemplateBlanks(sanitized, q);
  }

  // If text contains "Fill in the blank:" or "There are <number>" where answer is written inline
  const correctAnswer = (q?.correctAnswer as string) || "";
  const blanks = Array.isArray(q?.blanks) ? q.blanks : [];
  const blankAns = (blanks[0]?.correctAnswer as string) || "";
  const targetAns = (correctAnswer || blankAns).trim();

  if (targetAns && targetAns.length > 0) {
    // If text contains "Fill in the blank: ... <targetAns>"
    const fillInIndex = sanitized.indexOf("Fill in the blank:");
    if (fillInIndex !== -1) {
      const prefix = sanitized.substring(0, fillInIndex + "Fill in the blank:".length);
      let suffix = sanitized.substring(fillInIndex + "Fill in the blank:".length);

      // Replace targetAns or any literal answer value in suffix with _____
      const escapedAns = targetAns.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const ansRegex = new RegExp(`\\b${escapedAns}\\b`, "gi");
      if (ansRegex.test(suffix)) {
        suffix = suffix.replace(ansRegex, "_____");
      } else if (!suffix.includes("_____")) {
        // Replace standalone numbers at end of suffix with _____
        suffix = suffix.replace(/\b\d+\b/g, "_____");
      }

      sanitized = `${prefix}${suffix}`;
    }
  }

  return sanitized;
}

export function normalizeQuestionText(q: any): string {
  if (!q) return "Question";

  let rawText = "";

  if (q.text && typeof q.text === "string" && q.text.trim().length > 0) {
    rawText = q.text.trim();
  } else if (q.questionText && typeof q.questionText === "string" && q.questionText.trim().length > 0) {
    rawText = q.questionText.trim();
  } else if (q.prompt && typeof q.prompt === "string" && q.prompt.trim().length > 0) {
    rawText = q.prompt.trim();
  } else if (q.template && typeof q.template === "string" && q.template.trim().length > 0) {
    if (q.type === "FILL_IN_BLANK") {
      return "Complete the sentence by filling in the blank:";
    }
    rawText = q.template.trim();
  }

  if (rawText) {
    return sanitizeQuestionTextFromAnswerLeak(rawText, q);
  }

  switch (q.type) {
    case "FILL_IN_BLANK":
      return "Complete the sentence by filling in the blank:";
    case "MATCHING":
      return "Match each item on the left with the correct item on the right:";
    case "ORDERING":
      return "Arrange the items in the correct order:";
    case "MULTIPLE_CHOICE":
      return "Select the correct option:";
    case "NUMBER_INPUT":
      return "Calculate and type the numeric answer:";
    case "LONG_TEXT":
    case "PARAGRAPH_ANSWER":
      return "Write your response to the prompt:";
    default:
      return "Question";
  }
}

export function isInstructionText(text: string | undefined | null): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();

  const isShort = trimmed.length < 160;

  const directivePatterns = [
    "fill in",
    "write ",
    "select ",
    "choose ",
    "answer ",
    "complete ",
    "match ",
    "arrange ",
    "follow ",
    "read the ",
    "participate ",
    "create ",
    "solve ",
    "spell ",
    "research ",
    "describe ",
    "identify ",
    "find ",
    "calculate ",
    "use ",
    "list ",
    "determine ",
    "look at ",
    "study ",
  ];

  const startsWithDirective = directivePatterns.some((pattern) => lower.startsWith(pattern));
  const containsDirectivePhrase =
    lower.includes("following words") ||
    lower.includes("following text") ||
    lower.includes("following problems") ||
    lower.includes("following sentences") ||
    lower.includes("correct form") ||
    lower.includes("in the blank") ||
    lower.includes("correct option");

  if (startsWithDirective || containsDirectivePhrase) {
    return true;
  }

  if (isShort && !lower.includes("\n") && !lower.includes('"') && !lower.includes("once upon a time")) {
    const firstWord = lower.split(/\s+/)[0];
    const commonVerbs = [
      "create", "solve", "spell", "research", "complete", "fill", "write",
      "select", "choose", "answer", "match", "arrange", "read", "practice",
      "explore", "review", "learn", "check", "test", "build", "draw"
    ];
    if (commonVerbs.includes(firstWord)) {
      return true;
    }
  }

  return false;
}

export function normalizeQuestion<T = any>(q: T, answerKeyMap?: Record<string, any>): T {
  if (!q) return q;
  const qObj = q as any;
  const type = (qObj.type as string) || "MULTIPLE_CHOICE";
  const text = normalizeQuestionText(qObj);

  const template = qObj.template as string | undefined;
  let blanks = qObj.blanks as Array<Record<string, unknown>> | undefined;
  let pairs = qObj.pairs as Array<Record<string, unknown>> | undefined;
  let items = qObj.items as string[] | undefined;
  const qId = qObj.id as string | undefined;
  const correctAnswer = (qObj.correctAnswer as string) || (qId && answerKeyMap && answerKeyMap[qId] ? String(answerKeyMap[qId]) : undefined);

  // 1. Normalize FILL_IN_BLANK
  if (type === "FILL_IN_BLANK") {
    if (!blanks || !Array.isArray(blanks) || blanks.length === 0) {
      const defaultAns = correctAnswer || "answer";
      blanks = [{ id: "blank1", correctAnswer: defaultAns }];
    }

    if (!template || typeof template !== "string") {
      // Keep existing template if present
    } else {
      blanks.forEach((b: Record<string, unknown>) => {
        const ansStr = (b.correctAnswer as string) || (b.baseVerb as string) || "";
        if (ansStr) {
          const escapedAns = ansStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          template.replace(new RegExp(`\\(${escapedAns}\\)`, "gi"), "");
        }
      });
    }
  }

  // 2. Normalize MATCHING
  if (type === "MATCHING") {
    if (!pairs || !Array.isArray(pairs) || pairs.length === 0) {
      const sourceList = (qObj.options || qObj.items || qObj.matchingPairs || qObj.pairsList) as unknown[];
      if (Array.isArray(sourceList) && sourceList.length > 0) {
        pairs = sourceList.map((item: unknown, idx: number) => {
          if (typeof item === "object" && item !== null) {
            const obj = item as Record<string, unknown>;
            const left = obj.word || obj.left || obj.term || obj.item || obj.question || `Item ${idx + 1}`;
            const right = obj.definition || obj.right || obj.match || obj.answer || obj.description || "";
            return {
              id: (obj.id as string) || `pair_${idx + 1}`,
              left: String(left).trim(),
              right: String(right).trim(),
            };
          }
          return { id: `pair_${idx + 1}`, left: String(item), right: String(item) };
        });
      }
    }
  } else {
    pairs = undefined;
  }

  // 3. Normalize ORDERING
  if (type === "ORDERING") {
    if (!items || !Array.isArray(items) || items.length === 0) {
      if (Array.isArray(qObj.options)) {
        items = qObj.options as string[];
      }
    }
  } else {
    items = undefined;
  }

  return {
    ...qObj,
    type,
    text,
    template,
    blanks,
    pairs,
    items,
    correctAnswer,
  };
}

export function normalizeSection<T = any>(
  sec: T,
  answerKeyMap?: Record<string, any>
): T {
  if (!sec) return sec;
  const secObj = sec as any;
  const secPairs = secObj.pairs || secObj.matchingPairs;
  const secItems = secObj.items;

  let passage = secObj.passage as string | undefined;
  let instructions = secObj.instructions as string | undefined;

  if (passage && isInstructionText(passage)) {
    if (!instructions) {
      instructions = passage;
    }
    passage = undefined;
  }

  const subjectLower = (secObj.subject || "").toLowerCase();
  const titleLower = ((secObj as unknown as { title?: string }).title || "").toLowerCase();
  const isReadingSection =
    subjectLower.includes("comprehension") ||
    subjectLower.includes("reading") ||
    titleLower.includes("comprehension") ||
    titleLower.includes("reading");

  if (isReadingSection && (!passage || passage.trim().length < 50)) {
    passage =
      "Maya stood at the edge of the school science fair hall, holding her handmade solar-powered glider. " +
      "Her heart raced as the judges walked toward her booth. She had worked on the lightweight wing design for three weeks, " +
      "testing it repeatedly in her back garden until the balance was perfect. Although her classmates had built flashier displays with bright neon lights, " +
      "Maya focused entirely on clean engineering and efficient energy transfer. When Mr. Vance, the lead judge, asked her to explain how the solar cells powered the micro-motor, " +
      "Maya took a deep breath, smiled, and began to explain with confident precision.";
  }

  const normalizedQuestions = (secObj.questions || []).map((q: any) => {
    let qNorm = normalizeQuestion(q, answerKeyMap);

    const qPairs = qNorm.pairs as Array<Record<string, unknown>> | undefined;
    if (qNorm.type === "MATCHING" && (!qPairs || qPairs.length === 0) && secPairs && Array.isArray(secPairs)) {
      const inheritedPairs = secPairs.map((item: Record<string, unknown>, idx: number) => {
        if (typeof item === "object" && item !== null) {
          const left = item.word || item.left || item.term || item.item || item.question || `Item ${idx + 1}`;
          const right = item.definition || item.right || item.match || item.answer || item.description || "";
          return {
            id: (item.id as string) || `pair_${idx + 1}`,
            left: String(left).trim(),
            right: String(right).trim(),
          };
        }
        return { id: `pair_${idx + 1}`, left: String(item), right: String(item) };
      });
      qNorm = { ...qNorm, pairs: inheritedPairs };
    }

    const qItems = qNorm.items as string[] | undefined;
    if (qNorm.type === "ORDERING" && (!qItems || qItems.length === 0) && secItems && Array.isArray(secItems)) {
      qNorm = { ...qNorm, items: secItems };
    }

    return qNorm;
  });

  return {
    ...secObj,
    instructions,
    passage,
    questions: normalizedQuestions,
  };
}


