"use client";

import React from "react";
import { QuestionDefinition } from "@/types/worksheet.types";
import { MultipleChoiceQuestion } from "./MultipleChoiceQuestion";
import { FillInBlankQuestion } from "./FillInBlankQuestion";
import { ParagraphAnswerQuestion } from "./ParagraphAnswerQuestion";
import { MatchingQuestion } from "./MatchingQuestion";
import { OrderingQuestion } from "./OrderingQuestion";
import { NumberInputQuestion } from "./NumberInputQuestion";
import { LongTextQuestion } from "./LongTextQuestion";

interface Props {
  question: QuestionDefinition;
  value: unknown;
  onChange: (val: unknown) => void;
  disabled?: boolean;
}

export function QuestionRenderer({ question, value, onChange, disabled }: Props) {
  switch (question.type) {
    case "MULTIPLE_CHOICE":
      return (
        <MultipleChoiceQuestion
          question={question}
          value={typeof value === "string" ? value : ""}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "FILL_IN_BLANK":
      return (
        <FillInBlankQuestion
          question={question}
          value={typeof value === "object" && value !== null ? (value as Record<string, string>) : {}}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "PARAGRAPH_ANSWER":
      return (
        <ParagraphAnswerQuestion
          question={question}
          value={typeof value === "string" ? value : ""}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "MATCHING":
      return (
        <MatchingQuestion
          question={question}
          value={typeof value === "object" && value !== null ? (value as Record<string, string>) : {}}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "ORDERING":
      return (
        <OrderingQuestion
          question={question}
          value={Array.isArray(value) ? (value as string[]) : []}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "NUMBER_INPUT":
      return (
        <NumberInputQuestion
          question={question}
          value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "LONG_TEXT":
      return (
        <LongTextQuestion
          question={question}
          value={typeof value === "string" ? value : ""}
          onChange={onChange}
          disabled={disabled}
        />
      );

    default:
      return (
        <div className="p-4 rounded-xl bg-destructive/10 text-destructive text-xs font-bold">
          Unsupported question type: {(question as unknown as { type: string }).type}
        </div>
      );
  }
}
