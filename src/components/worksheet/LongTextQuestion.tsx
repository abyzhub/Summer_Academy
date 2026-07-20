"use client";

import React from "react";
import { LongTextQuestion as LongTextType } from "@/types/worksheet.types";
import { HelpCircle, Sparkles, Edit3 } from "lucide-react";

interface Props {
  question: LongTextType;
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}

export function LongTextQuestion({ question, value = "", onChange, disabled }: Props) {
  const wordCount = value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0;
  const minWords = question.minWords || 15;
  const isEnough = wordCount >= minWords;

  return (
    <div className="space-y-4">
      {question.promptGuidance && question.promptGuidance.length > 0 && (
        <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs font-medium space-y-2">
          <div className="flex items-center gap-1.5 text-purple-700 dark:text-purple-300 font-bold">
            <Sparkles className="h-4 w-4 text-purple-500" />
            Writing Ideas & Prompts:
          </div>
          <ul className="list-disc list-inside space-y-1 text-muted-foreground pl-1">
            {question.promptGuidance.map((prompt, idx) => (
              <li key={idx}>{prompt}</li>
            ))}
          </ul>
        </div>
      )}

      {question.supportHint && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-semibold">
          <HelpCircle className="h-4 w-4 shrink-0 text-amber-500" />
          <span><strong>Hint:</strong> {question.supportHint}</span>
        </div>
      )}

      <div className="space-y-2">
        <textarea
          rows={6}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={question.placeholder || "Write your detailed response here..."}
          className="w-full p-4 rounded-xl border border-border focus:border-primary bg-background text-sm font-medium text-foreground outline-none transition-all shadow-inner resize-y min-h-[150px]"
        />

        <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Edit3 className="h-3.5 w-3.5" />
            Recommended: {minWords}+ words
          </span>
          <span className={`px-2 py-0.5 rounded ${isEnough ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" : "bg-secondary text-muted-foreground"}`}>
            {wordCount} words {isEnough ? "✓" : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
