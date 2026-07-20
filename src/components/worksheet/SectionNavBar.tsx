"use client";

import React from "react";
import { WorksheetSection, StudentAnswersMap } from "@/types/worksheet.types";
import { Star, Zap, CheckCircle2 } from "lucide-react";

interface Props {
  sections: WorksheetSection[];
  activeSectionIdx: number;
  onSelectSection: (idx: number) => void;
  answers: StudentAnswersMap;
}

export function SectionNavBar({
  sections,
  activeSectionIdx,
  onSelectSection,
  answers,
}: Props) {
  return (
    <div className="w-full overflow-x-auto pb-2 scrollbar-none">
      <div className="flex items-center gap-2 min-w-max">
        {sections.map((sec, idx) => {
          const isActive = idx === activeSectionIdx;

          // Calculate section completion count
          const totalQuestions = sec.questions.length;
          const answeredCount = sec.questions.filter((q) => {
            const val = answers[q.id];
            if (val === undefined || val === null || val === "") return false;
            if (typeof val === "object" && Object.keys(val).length === 0) return false;
            if (Array.isArray(val) && val.length === 0) return false;
            return true;
          }).length;

          const isComplete = answeredCount === totalQuestions && totalQuestions > 0;

          // Styling variations for Challenge Star and Super Challenge
          let buttonStyle = "border-border bg-card text-foreground hover:border-primary/50";
          let activeStyle = "border-primary bg-primary text-primary-foreground shadow-md";

          if (sec.isChallenge) {
            buttonStyle = "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:border-amber-500/60";
            activeStyle = "border-amber-500 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black shadow-lg shadow-amber-500/20";
          } else if (sec.isSuperChallenge) {
            buttonStyle = "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300 hover:border-purple-500/60";
            activeStyle = "border-purple-500 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-black shadow-lg shadow-purple-500/20";
          }

          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => onSelectSection(idx)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all duration-200 shrink-0 ${
                isActive ? activeStyle : buttonStyle
              }`}
            >
              {sec.isChallenge && <Star className="h-3.5 w-3.5 fill-current shrink-0" />}
              {sec.isSuperChallenge && <Zap className="h-3.5 w-3.5 fill-current shrink-0" />}

              <span>{sec.title}</span>

              <span className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                isActive
                  ? "bg-black/20 text-white"
                  : isComplete
                  ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/20"
                  : "bg-secondary text-muted-foreground"
              }`}>
                {isComplete ? <CheckCircle2 className="h-3 w-3 shrink-0" /> : `${answeredCount}/${totalQuestions}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
