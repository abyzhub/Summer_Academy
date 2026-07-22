"use client";

import React from "react";
import { MatchingQuestion as MatchingType } from "@/types/worksheet.types";
import { ArrowRight, HelpCircle } from "lucide-react";

interface Props {
  question: MatchingType;
  value: Record<string, string>;
  onChange: (val: Record<string, string>) => void;
  disabled?: boolean;
}

export function MatchingQuestion({ question, value = {}, onChange, disabled }: Props) {
  const pairs = question.pairs || [];

  // Extract all right options and shuffle them so dropdown order is randomized
  const rightOptions = React.useMemo(() => {
    const rawOptions = Array.from(new Set(pairs.map((p) => p.right)));
    if (rawOptions.length <= 1) return rawOptions;

    const shuffled = [...rawOptions];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // Guarantee that shuffled order does not match exact raw input order if length > 1
    if (shuffled.every((opt, idx) => opt === rawOptions[idx])) {
      shuffled.push(shuffled.shift()!);
    }

    return shuffled;
  }, [question.id, pairs]);

  const handlePairChange = (pairId: string, selectedRight: string) => {
    onChange({
      ...value,
      [pairId]: selectedRight,
    });
  };

  return (
    <div className="space-y-4">
      {question.supportHint && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-semibold">
          <HelpCircle className="h-4 w-4 shrink-0 text-amber-500" />
          <span><strong>Hint:</strong> {question.supportHint}</span>
        </div>
      )}

      <div className="space-y-3">
        {pairs.map((pair, idx) => {
          const selected = value[pair.id] || "";

          return (
            <div
              key={pair.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-border bg-card shadow-sm hover:border-primary/40 transition-all"
            >
              {/* Left Item */}
              <div className="flex items-center gap-3 font-bold text-sm text-foreground sm:w-1/2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-extrabold border border-primary/20">
                  {idx + 1}
                </span>
                <span>{pair.left}</span>
              </div>

              <ArrowRight className="h-4 w-4 text-muted-foreground hidden sm:block shrink-0" />

              {/* Right Select Dropdown */}
              <div className="sm:w-1/2">
                <select
                  disabled={disabled}
                  value={selected}
                  onChange={(e) => handlePairChange(pair.id, e.target.value)}
                  className={`w-full p-2.5 rounded-lg border text-xs font-bold outline-none transition-all shadow-inner ${
                    selected
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  <option value="" disabled>
                    -- Select Match --
                  </option>
                  {rightOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
