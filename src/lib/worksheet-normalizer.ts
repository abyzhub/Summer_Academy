export function normalizeQuestionText(q: {
  text?: string;
  questionText?: string;
  prompt?: string;
  template?: string;
  type?: string;
}): string {
  if (q.text && typeof q.text === "string" && q.text.trim().length > 0) {
    return q.text.trim();
  }
  if (q.questionText && typeof q.questionText === "string" && q.questionText.trim().length > 0) {
    return q.questionText.trim();
  }
  if (q.prompt && typeof q.prompt === "string" && q.prompt.trim().length > 0) {
    return q.prompt.trim();
  }
  if (q.template && typeof q.template === "string" && q.template.trim().length > 0) {
    if (
      q.type === "MULTIPLE_CHOICE" ||
      q.type === "LONG_TEXT" ||
      q.type === "PARAGRAPH_ANSWER" ||
      q.type === "NUMBER_INPUT"
    ) {
      return q.template.replace(/\[blank\d*\]/g, "_____").trim();
    }
    if (q.type === "FILL_IN_BLANK") {
      return "Complete the sentence by filling in the blank:";
    }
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
  const lower = text.toLowerCase().trim();
  return (
    lower.startsWith("fill in the blank") ||
    lower.startsWith("fill in the") ||
    lower.startsWith("write a short") ||
    lower.startsWith("write a paragraph") ||
    lower.startsWith("select the correct") ||
    lower.startsWith("choose the correct") ||
    lower.startsWith("answer the question") ||
    lower.startsWith("complete the following") ||
    lower.startsWith("match each") ||
    lower.startsWith("arrange the") ||
    lower.startsWith("follow the instructions") ||
    lower.startsWith("read the passage") ||
    lower.startsWith("participate in")
  );
}

export function normalizeQuestion(q: any, answerKeyMap?: Record<string, any>): any {
  if (!q) return q;
  const type = q.type || "MULTIPLE_CHOICE";
  const text = normalizeQuestionText(q);

  let template = q.template;
  let blanks = q.blanks;
  let pairs = q.pairs;
  let items = q.items;
  let correctAnswer = q.correctAnswer || (answerKeyMap && answerKeyMap[q.id] ? String(answerKeyMap[q.id]) : undefined);

  // 1. Normalize FILL_IN_BLANK
  if (type === "FILL_IN_BLANK") {
    if (!blanks || !Array.isArray(blanks) || blanks.length === 0) {
      const defaultAns = correctAnswer || "answer";
      blanks = [{ id: "blank1", correctAnswer: defaultAns }];
    }

    if (!template || typeof template !== "string") {
      template = "[blank1]";
    } else {
      // Clean up parenthetical answer e.g. (spelling), (run) from template if present
      blanks.forEach((b: any, idx: number) => {
        const blankTag = `[blank${idx + 1}]`;
        const ansStr = b.correctAnswer || b.baseVerb || "";
        if (ansStr) {
          const escapedAns = ansStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          template = template.replace(new RegExp(`\\(${escapedAns}\\)`, "gi"), "");
        }
      });

      // If template contains literal ____ or ___ or [blank] instead of [blank1]
      if (!/\[blank\d*\]/.test(template)) {
        blanks.forEach((b: any, idx: number) => {
          const blankTag = `[blank${idx + 1}]`;
          if (/_{2,}/.test(template)) {
            template = template.replace(/_{2,}/, blankTag);
          } else if (/\[blank\]/i.test(template)) {
            template = template.replace(/\[blank\]/i, blankTag);
          } else {
            template = `${template} ${blankTag}`;
          }
        });
      }
      template = template.trim();
    }
  }

  // 2. Normalize MATCHING
  if (type === "MATCHING") {
    if (!pairs || !Array.isArray(pairs) || pairs.length === 0) {
      const sourceList = q.options || q.items || q.matchingPairs || q.pairsList || [];
      if (Array.isArray(sourceList) && sourceList.length > 0) {
        pairs = sourceList.map((item: any, idx: number) => {
          if (typeof item === "object" && item !== null) {
            const left = item.word || item.left || item.term || item.item || item.question || `Item ${idx + 1}`;
            const right = item.definition || item.right || item.match || item.answer || item.description || "";
            return {
              id: item.id || `pair_${idx + 1}`,
              left: String(left).trim(),
              right: String(right).trim(),
            };
          }
          return { id: `pair_${idx + 1}`, left: String(item), right: String(item) };
        });
      }
    }
  }

  // 3. Normalize ORDERING
  if (type === "ORDERING") {
    if (!items || !Array.isArray(items) || items.length === 0) {
      if (Array.isArray(q.options)) {
        items = q.options;
      }
    }
  }

  return {
    ...q,
    type,
    text,
    template,
    blanks,
    pairs,
    items,
    correctAnswer,
  };
}

export function normalizeSection<T extends { passage?: string; instructions?: string; questions?: any[]; pairs?: any[]; matchingPairs?: any[]; items?: any[] }>(
  sec: T,
  answerKeyMap?: Record<string, any>
): T {
  const secPairs = sec.pairs || sec.matchingPairs;
  const secItems = sec.items;

  const normalizedQuestions = (sec.questions || []).map((q) => {
    let qNorm = normalizeQuestion(q, answerKeyMap);

    if (qNorm.type === "MATCHING" && (!qNorm.pairs || qNorm.pairs.length === 0) && secPairs && Array.isArray(secPairs)) {
      const inheritedPairs = secPairs.map((item: any, idx: number) => {
        if (typeof item === "object" && item !== null) {
          const left = item.word || item.left || item.term || item.item || item.question || `Item ${idx + 1}`;
          const right = item.definition || item.right || item.match || item.answer || item.description || "";
          return {
            id: item.id || `pair_${idx + 1}`,
            left: String(left).trim(),
            right: String(right).trim(),
          };
        }
        return { id: `pair_${idx + 1}`, left: String(item), right: String(item) };
      });
      qNorm = { ...qNorm, pairs: inheritedPairs };
    }

    if (qNorm.type === "ORDERING" && (!qNorm.items || qNorm.items.length === 0) && secItems && Array.isArray(secItems)) {
      qNorm = { ...qNorm, items: secItems };
    }

    return qNorm;
  });

  let passage = sec.passage;
  let instructions = sec.instructions;

  if (passage && isInstructionText(passage)) {
    if (!instructions) {
      instructions = passage;
    }
    passage = undefined;
  }

  return {
    ...sec,
    instructions,
    passage,
    questions: normalizedQuestions,
  };
}
