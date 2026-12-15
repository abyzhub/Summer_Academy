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
  const correctAnswer = q?.correctAnswer ?? "";
  const blanks = Array.isArray(q?.blanks) ? q.blanks : [];
  const blankAns = blanks[0]?.correctAnswer ?? "";
  const targetAns = String(correctAnswer !== "" ? correctAnswer : blankAns).trim();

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

  // Long multi-sentence texts are passages even if they happen to start with "Use" or "Find"
  const startsWithDirective = isShort && directivePatterns.some((pattern) => lower.startsWith(pattern));
  const containsDirectivePhrase =
    isShort && (
    lower.includes("following words") ||
    lower.includes("following text") ||
    lower.includes("following problems") ||
    lower.includes("following sentences") ||
    lower.includes("correct form") ||
    lower.includes("in the blank") ||
    lower.includes("correct option"));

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

  let template = qObj.template as string | undefined;
  let blanks = qObj.blanks as Array<Record<string, unknown>> | undefined;
  let pairs = qObj.pairs as Array<Record<string, unknown>> | undefined;
  let items = qObj.items as string[] | undefined;
  const qId = qObj.id as string | undefined;
  const keyedAnswer = qId && answerKeyMap ? answerKeyMap[qId] : undefined;
  // Use ?? so a legitimate answer of 0 is preserved
  const rawCorrect = qObj.correctAnswer ?? (typeof keyedAnswer === "object" ? undefined : keyedAnswer);
  const correctAnswer = rawCorrect === undefined || rawCorrect === null || rawCorrect === "" ? undefined : rawCorrect;

  // 1. Normalize FILL_IN_BLANK
  if (type === "FILL_IN_BLANK") {
    if (!blanks || !Array.isArray(blanks) || blanks.length === 0) {
      // Without any answer the question cannot be graded; leave blanks empty so validation flags it
      blanks = correctAnswer !== undefined ? [{ id: "blank1", correctAnswer: String(correctAnswer) }] : [];
    } else if (keyedAnswer && typeof keyedAnswer === "object" && !Array.isArray(keyedAnswer)) {
      // Answer key may provide per-blank answers: { blank1: "...", blank2: "..." }
      const keyed = keyedAnswer as Record<string, unknown>;
      blanks = blanks.map((b) =>
        b.correctAnswer === undefined || b.correctAnswer === null || b.correctAnswer === ""
          ? { ...b, correctAnswer: keyed[b.id as string] !== undefined ? String(keyed[b.id as string]) : b.correctAnswer }
          : b
      );
    }

    // Ensure every blank has a stable id matching its [blankN] tag
    blanks = blanks.map((b, idx) => ({ ...b, id: (b.id as string) || `blank${idx + 1}` }));

    if (template && typeof template === "string") {
      // Normalise bare "[blank]" tags to "[blank1]", "[blank2]", ... so they match blank ids
      let bareIdx = 0;
      template = template.replace(/\[blank\]/gi, () => `[blank${++bareIdx}]`);

      // Strip "(answer)" hints that leak the solution into the template
      for (const b of blanks) {
        const ansStr = String(b.correctAnswer ?? "");
        if (ansStr) {
          const escapedAns = ansStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          template = template.replace(new RegExp(`\\s*\\(${escapedAns}\\)`, "gi"), "");
        }
      }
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
          return parsePairString(String(item), idx);
        }).filter((p): p is { id: string; left: string; right: string } => p !== null && p.right !== "");
      }
    }
    if (pairs) {
      pairs = pairs.map((p, idx) => ({ ...p, id: (p.id as string) || `pair_${idx + 1}` }));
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

  // ORDERING needs a correctOrder: take it from the answer key, else assume items were authored in order
  let correctOrder = qObj.correctOrder as string[] | undefined;
  if (type === "ORDERING" && (!Array.isArray(correctOrder) || correctOrder.length === 0)) {
    if (Array.isArray(keyedAnswer)) {
      correctOrder = (keyedAnswer as unknown[]).map(String);
    } else if (Array.isArray(items)) {
      correctOrder = [...items];
    }
  }

  return {
    ...qObj,
    type,
    text,
    template,
    blanks,
    pairs,
    items,
    correctOrder,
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

  if (isReadingSection && passage && passage.trim().length === 0) {
    passage = undefined;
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
        return parsePairString(String(item), idx);
      }).filter((p: { right: string } | null) => p !== null && p.right !== "");
      qNorm = { ...qNorm, pairs: inheritedPairs };
    }

    const qItems = qNorm.items as string[] | undefined;
    if (qNorm.type === "ORDERING" && (!qItems || qItems.length === 0) && secItems && Array.isArray(secItems)) {
      const existingOrder = qNorm.correctOrder as string[] | undefined;
      qNorm = { ...qNorm, items: secItems, correctOrder: existingOrder && existingOrder.length > 0 ? existingOrder : [...secItems] };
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

/** Parses "left - right", "left: right" or "left -> right" into a pair; returns null if it can't be split. */
function parsePairString(raw: string, idx: number): { id: string; left: string; right: string } | null {
  const match = raw.match(/^(.+?)\s*(?:->|→|=>|:|\s-\s|\s–\s)\s*(.+)$/);
  if (!match) return null;
  return { id: `pair_${idx + 1}`, left: match[1].trim(), right: match[2].trim() };
}
