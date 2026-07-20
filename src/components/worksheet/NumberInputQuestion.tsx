"use client";

import React from "react";
import { NumberInputQuestion as NumberInputType } from "@/types/worksheet.types";
import { HelpCircle, Hash } from "lucide-react";

interface Props {
  question: NumberInputType;
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}

export function NumberInputQuestion({ question, value = "", onChange, disabled }: Props) {
  return (
    <div className="space-y-4">
      {question.supportHint && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-semibold">
          <HelpCircle className="h-4 w-4 shrink-0 text-amber-500" />
          <span><strong>Hint:</strong> {question.supportHint}</span>
        </div>
      )}

      <div className="space-y-2">
        <div className="relative flex items-center">
          <div className="absolute left-3.5 text-muted-foreground">
            <Hash className="h-4 w-4" />
          </div>
          <input
            type="number"
            step="any"
            disabled={disabled}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Type numeric answer..."
            className="w-full pl-10 pr-16 py-3.5 rounded-xl border border-border focus:border-primary bg-background text-base font-bold text-foreground outline-none transition-all shadow-inner"
          />
          {question.unit && (
            <span className="absolute right-3.5 text-xs font-black text-muted-foreground bg-secondary px-2 py-1 rounded">
              {question.unit}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
