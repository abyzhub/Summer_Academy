"use client";

import React from "react";
import { ParagraphAnswerQuestion as ParagraphType } from "@/types/worksheet.types";
import { HelpCircle, FileText } from "lucide-react";

interface Props {
  question: ParagraphType;
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}

export function ParagraphAnswerQuestion({ question, value = "", onChange, disabled }: Props) {
  const wordCount = value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0;
  const minWords = question.minWords || 5;
  const isEnough = wordCount >= minWords;

  return (
    <div className="space-y-4">
      {question.supportHint && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-semibold">
          <HelpCircle className="h-4 w-4 shrink-0 text-amber-500" />
          <span><strong>Hint:</strong> {question.supportHint}</span>
        </div>
      )}

      <div className="space-y-2">
        <div className="relative">
          <textarea
            rows={4}
            disabled={disabled}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={question.placeholder || "Type your explanation in 2-3 sentences..."}
            className="w-full p-4 rounded-xl border border-border focus:border-primary bg-background text-sm font-medium text-foreground outline-none transition-all shadow-inner resize-y min-h-[110px]"
          />
        </div>

        <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Min words: {minWords}
          </span>
          <span className={`px-2 py-0.5 rounded ${isEnough ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" : "bg-secondary text-muted-foreground"}`}>
            {wordCount} {wordCount === 1 ? "word" : "words"} {isEnough ? "✓" : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
