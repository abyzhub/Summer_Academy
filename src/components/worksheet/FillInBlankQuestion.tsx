"use client";

import React from "react";
import { FillInBlankQuestion as FillInBlankType } from "@/types/worksheet.types";
import { HelpCircle } from "lucide-react";

interface Props {
  question: FillInBlankType;
  value: Record<string, string>;
  onChange: (val: Record<string, string>) => void;
  disabled?: boolean;
}

export function FillInBlankQuestion({ question, value = {}, onChange, disabled }: Props) {
  const handleBlankChange = (blankId: string, text: string) => {
    onChange({
      ...value,
      [blankId]: text,
    });
  };

  // Render template with inline inputs
  const renderTemplateParts = () => {
    const parts = question.template.split(/(\[blank\d*\])/g);

    return (
      <div className="leading-loose text-base font-semibold text-foreground flex flex-wrap items-center gap-2">
        {parts.map((part, index) => {
          const match = part.match(/^\[(blank\d*)\]$/);
          if (match) {
            const blankId = match[1];
            const blankValue = value[blankId] || "";

            return (
              <input
                key={`${blankId}-${index}`}
                type="text"
                disabled={disabled}
                value={blankValue}
                onChange={(e) => handleBlankChange(blankId, e.target.value)}
                placeholder="type answer..."
                className="px-3 py-1.5 rounded-lg border-2 border-primary/40 focus:border-primary bg-card text-foreground font-bold text-sm outline-none transition-all shadow-inner min-w-[130px] max-w-[200px]"
              />
            );
          }
          return <span key={index}>{part}</span>;
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {question.supportHint && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-semibold">
          <HelpCircle className="h-4 w-4 shrink-0 text-amber-500" />
          <span><strong>Hint:</strong> {question.supportHint}</span>
        </div>
      )}

      <div className="p-5 rounded-xl border border-border bg-secondary/20 shadow-sm">
        {renderTemplateParts()}
      </div>
    </div>
  );
}
