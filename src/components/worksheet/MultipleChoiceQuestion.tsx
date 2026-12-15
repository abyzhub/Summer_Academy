"use client";

import React from "react";
import { MultipleChoiceQuestion as MultipleChoiceType } from "@/types/worksheet.types";
import { CheckCircle2, HelpCircle } from "lucide-react";

interface Props {
  question: MultipleChoiceType;
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}

export function MultipleChoiceQuestion({ question, value, onChange, disabled }: Props) {
  const letters = ["A", "B", "C", "D", "E", "F"];

  return (
    <div className="space-y-4">
      {question.supportHint && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-semibold">
          <HelpCircle className="h-4 w-4 shrink-0 text-amber-500" />
          <span><strong>Hint:</strong> {question.supportHint}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        {question.options.map((opt, idx) => {
          const isSelected = value === opt;
          const letter = letters[idx] || `${idx + 1}`;

          return (
            <button
              key={`${idx}-${opt}`}
              type="button"
              disabled={disabled}
              onClick={() => onChange(opt)}
              className={`group relative flex items-center justify-between p-4 rounded-xl border text-left text-sm font-bold transition-all duration-200 ${
                isSelected
                  ? "border-primary bg-primary/10 text-primary shadow-md ring-2 ring-primary/30"
                  : "border-border hover:border-primary/50 bg-card hover:bg-secondary/40 text-foreground"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black transition-colors ${
                  isSelected 
                    ? "bg-primary text-primary-foreground" 
                    : "bg-secondary text-muted-foreground group-hover:bg-primary/20 group-hover:text-primary"
                }`}>
                  {letter}
                </span>
                <span className="leading-snug">{opt}</span>
              </div>

              <div className={`h-5 w-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border"
              }`}>
                {isSelected && <CheckCircle2 className="h-4 w-4" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
