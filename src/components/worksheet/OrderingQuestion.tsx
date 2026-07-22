"use client";

import React, { useEffect } from "react";
import { OrderingQuestion as OrderingType } from "@/types/worksheet.types";
import { ChevronUp, ChevronDown, GripVertical, HelpCircle } from "lucide-react";

interface Props {
  question: OrderingType;
  value: string[];
  onChange: (val: string[]) => void;
  disabled?: boolean;
}

export function OrderingQuestion({ question, value = [], onChange, disabled }: Props) {
  const qItems = question.items || [];

  const initialShuffledItems = React.useMemo(() => {
    if (!qItems || qItems.length <= 1) return qItems;

    const copy = [...qItems];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    if (copy.every((it, idx) => it === qItems[idx])) {
      copy.push(copy.shift()!);
    }

    return copy;
  }, [question.id, qItems]);

  // Initialize current order with value or initialShuffledItems
  const items = value && value.length > 0 ? value : initialShuffledItems;

  useEffect(() => {
    if ((!value || value.length === 0) && initialShuffledItems.length > 0) {
      onChange(initialShuffledItems);
    }
  }, [value, initialShuffledItems, onChange]);

  const moveItem = (index: number, direction: "up" | "down") => {
    const newItems = [...items];
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newItems.length) return;

    const temp = newItems[index];
    newItems[index] = newItems[targetIdx];
    newItems[targetIdx] = temp;

    onChange(newItems);
  };

  return (
    <div className="space-y-4">
      {question.supportHint && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-semibold">
          <HelpCircle className="h-4 w-4 shrink-0 text-amber-500" />
          <span><strong>Hint:</strong> {question.supportHint}</span>
        </div>
      )}

      <div className="space-y-2">
        {items.map((item, idx) => (
          <div
            key={`${item}-${idx}`}
            className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-card shadow-sm hover:border-primary/40 transition-all"
          >
            <div className="flex items-center gap-3">
              <GripVertical className="h-4 w-4 text-muted-foreground" />
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-extrabold border border-primary/20">
                {idx + 1}
              </span>
              <span className="text-sm font-bold text-foreground">{item}</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={disabled || idx === 0}
                onClick={() => moveItem(idx, "up")}
                className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
                title="Move Up"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={disabled || idx === items.length - 1}
                onClick={() => moveItem(idx, "down")}
                className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
                title="Move Down"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground text-center font-bold">
        Use the up & down arrows to arrange items in the correct order.
      </p>
    </div>
  );
}
