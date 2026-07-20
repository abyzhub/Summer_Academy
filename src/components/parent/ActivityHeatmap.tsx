"use client";

import React from "react";

interface AttemptActivity {
  completedAt: string | Date;
  score: number;
  totalQuestions: number;
}

interface Props {
  attempts: AttemptActivity[];
  daysCount?: number;
}

export function ActivityHeatmap({ attempts, daysCount = 30 }: Props) {
  // Generate last N days array
  const today = new Date();
  const days: Array<{ dateStr: string; label: string; count: number }> = [];

  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    days.push({ dateStr, label, count: 0 });
  }

  // Aggregate attempt counts per date
  const dayMap = new Map(days.map((day) => [day.dateStr, day]));
  attempts.forEach((a) => {
    const dStr = new Date(a.completedAt).toISOString().split("T")[0];
    if (dayMap.has(dStr)) {
      dayMap.get(dStr)!.count += 1;
    }
  });

  const getIntensityColor = (count: number) => {
    if (count === 0) return "bg-secondary/40 border-border/40 text-muted-foreground";
    if (count === 1) return "bg-emerald-500/30 border-emerald-500/40 text-emerald-600 dark:text-emerald-300";
    if (count === 2) return "bg-emerald-500/60 border-emerald-500/70 text-emerald-950 dark:text-emerald-100 font-bold";
    return "bg-emerald-500 border-emerald-600 text-slate-950 font-black shadow-xs";
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
        <span>30-Day Activity Heatmap</span>
        <div className="flex items-center gap-1.5 text-[10px]">
          <span>Less</span>
          <div className="h-3 w-3 rounded bg-secondary/40 border border-border/40" />
          <div className="h-3 w-3 rounded bg-emerald-500/30 border border-emerald-500/40" />
          <div className="h-3 w-3 rounded bg-emerald-500/60 border border-emerald-500/70" />
          <div className="h-3 w-3 rounded bg-emerald-500 border border-emerald-600" />
          <span>More</span>
        </div>
      </div>

      <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-15 gap-1.5">
        {days.map((day) => (
          <div
            key={day.dateStr}
            className={`h-9 rounded-lg border flex flex-col items-center justify-center p-1 transition-all group relative ${getIntensityColor(
              day.count
            )}`}
            title={`${day.label}: ${day.count} quests completed`}
          >
            <span className="text-[9px] leading-tight font-extrabold">{day.label.split(" ")[1]}</span>
            {day.count > 0 && (
              <span className="text-[8px] leading-none font-black">{day.count}x</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
