"use client";

import React from "react";
import { 
  Brain, 
  Flame, 
  Target, 
  TrendingUp, 
  Zap, 
  ArrowUpRight, 
  CheckCircle2, 
  AlertCircle, 
  Layers,
  Settings
} from "lucide-react";

export interface DomainAnalyticItem {
  id: string;
  domain: string;
  accuracy: number;
  averageAccuracy: number;
  recentAccuracy?: number;
  totalTimeSeconds: number;
  avgTimeSeconds: number;
  attemptsCount: number;
  totalXP: number;
  currentStreak: number;
  highestStreak: number;
  difficulty: string;
  recommendation: "Increase difficulty" | "Keep same" | "Focus & Support" | "Challenge";
  recReason?: string | null;
}

export interface SubjectSkillChip {
  name: string;
  status: string; // LEARNING | MASTERED | PAUSED
  isNext: boolean;
  focus: boolean;
  recentPct: number | null;
}

interface Props {
  studentName: string;
  /** Skills inside each subject card, keyed by subject */
  skillsBySubject?: Record<string, SubjectSkillChip[]>;
  currentStreak: number;
  highestStreak: number;
  analytics: DomainAnalyticItem[];
  onUpdateDifficulty?: (domain: string, difficulty: string) => void;
}

export function LearningEngineCard({
  studentName,
  currentStreak,
  highestStreak,
  analytics,
  onUpdateDifficulty,
  skillsBySubject,
}: Props) {
  // Compute overall stats across all domains
  const totalAttempts = analytics.reduce((acc, a) => acc + a.attemptsCount, 0);
  const attemptedDomains = analytics.filter((a) => a.attemptsCount > 0);
  const overallAvg = attemptedDomains.length > 0
    ? Math.round(attemptedDomains.reduce((acc, a) => acc + a.averageAccuracy, 0) / attemptedDomains.length)
    : 0;

  const formatTime = (secs: number) => {
    if (!secs || secs === 0) return "--";
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    if (mins > 0) return `${mins}m ${s}s`;
    return `${s}s`;
  };

  const getRecommendationBadge = (rec: string) => {
    switch (rec) {
      case "Increase difficulty":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-xs">
            <ArrowUpRight className="h-3.5 w-3.5" />
            Increase difficulty
          </span>
        );

      case "Challenge":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-gradient-to-r from-purple-500/20 to-pink-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/30 shadow-xs">
            <Zap className="h-3.5 w-3.5 fill-current" />
            Challenge Mode
          </span>
        );

      case "Focus & Support":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-xs">
            <AlertCircle className="h-3.5 w-3.5" />
            Focus & Support
          </span>
        );

      case "Keep same":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 shadow-xs">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Keep same
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20 shadow-inner">
              <Brain className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-primary/10 text-primary border border-primary/20">
                  Adaptive Learning Engine
                </span>
                <span className="text-xs text-muted-foreground font-bold">11 Domains Tracked</span>
              </div>
              <h2 className="text-2xl font-title font-extrabold tracking-tight mt-0.5">
                {studentName}&apos;s Learning Analytics
              </h2>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-600 dark:text-orange-400">
              <Flame className="h-6 w-6 fill-orange-500" />
              <div>
                <span className="text-[10px] font-bold uppercase block text-muted-foreground">Streak (Best: {highestStreak})</span>
                <span className="text-base font-black">{currentStreak} Days</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary">
              <Target className="h-6 w-6" />
              <div>
                <span className="text-[10px] font-bold uppercase block text-muted-foreground">Overall Avg</span>
                <span className="text-base font-black">{overallAvg}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Recommendation Summary Alert Box */}
      <div className="p-4 rounded-xl border border-border bg-secondary/30 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-primary" />
            Adaptive Recommendations & Manual Overrides
          </h3>
          <span className="text-[11px] font-bold text-muted-foreground">
            {totalAttempts} Completed Quests
          </span>
        </div>
        <p className="text-xs text-muted-foreground font-medium">
          Evaluated deterministically from accuracy, average score, attempt count, and completion speed. Parents can manually override difficulty levels anytime below.
        </p>
      </div>

      {/* 3. 11 Domain Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {analytics.map((item) => {
          const hasData = item.attemptsCount > 0;

          return (
            <div
              key={item.domain}
              className={`p-5 rounded-xl border transition-all space-y-4 ${
                hasData
                  ? "border-border bg-card shadow-sm hover:border-primary/40"
                  : "border-border/60 bg-card/60 opacity-80"
              }`}
            >
              {/* Domain Header & Recommendation */}
              <div className="flex items-start justify-between gap-2 border-b border-border/50 pb-3">
                <div>
                  <h4 className="font-title font-extrabold text-base leading-snug">{item.domain}</h4>
                  <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Layers className="h-3 w-3" />
                    Current: <strong className="text-foreground">{item.difficulty}</strong>
                  </span>
                </div>
                {getRecommendationBadge(item.recommendation)}
              </div>

              {/* Interactive Parent Manual Difficulty Selector */}
              {onUpdateDifficulty && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] font-extrabold uppercase text-muted-foreground flex items-center gap-1">
                    <Settings className="h-3 w-3 text-primary" />
                    Parent Difficulty Override:
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {["Beginner", "Intermediate", "Advanced", "Challenge"].map((lvl) => {
                      const isSelected = item.difficulty === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => onUpdateDifficulty(item.domain, lvl)}
                          className={`py-1 rounded text-[10px] font-black transition-all ${
                            isSelected
                              ? "bg-primary text-primary-foreground shadow-xs scale-105"
                              : "bg-secondary/60 hover:bg-secondary text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {lvl}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Accuracy progress bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-muted-foreground">Average Accuracy</span>
                  <span className="text-foreground">
                    {Math.round(item.averageAccuracy)}%
                    {item.recentAccuracy !== undefined && item.attemptsCount > 0 && (
                      <span className="text-muted-foreground font-medium"> · recent {Math.round(item.recentAccuracy)}%</span>
                    )}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden border border-border/40">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${Math.min(100, item.averageAccuracy)}%` }}
                  />
                </div>
              </div>

              {/* Stats Footer */}
              <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px] font-bold border-t border-border/40">
                <div className="p-1.5 rounded bg-secondary/40">
                  <span className="text-[9px] text-muted-foreground block uppercase">Attempts</span>
                  <span>{item.attemptsCount}</span>
                </div>
                <div className="p-1.5 rounded bg-secondary/40">
                  <span className="text-[9px] text-muted-foreground block uppercase">Avg Time</span>
                  <span>{formatTime(item.avgTimeSeconds)}</span>
                </div>
                <div className="p-1.5 rounded bg-secondary/40">
                  <span className="text-[9px] text-muted-foreground block uppercase">XP Earned</span>
                  <span className="text-primary">+{item.totalXP}</span>
                </div>
              </div>

              {/* Skills inside this subject */}
              {(() => {
                const chips = (skillsBySubject?.[item.domain] || []).filter((c) => c.status !== "PAUSED");
                if (chips.length === 0) return null;
                const mastered = chips.filter((c) => c.status === "MASTERED").length;
                return (
                  <div className="space-y-1.5">
                    <span className="text-[9px] text-muted-foreground block uppercase font-bold">
                      Skills · {mastered}/{chips.length} mastered
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {chips.map((c) => (
                        <span
                          key={c.name}
                          title={c.recentPct !== null ? `Recent accuracy ${c.recentPct}%` : "Not practised yet"}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                            c.status === "MASTERED"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                              : c.isNext
                              ? "bg-primary/10 text-primary border-primary/40"
                              : "bg-secondary/40 text-muted-foreground border-border"
                          }`}
                        >
                          {c.status === "MASTERED" ? "✓ " : c.focus ? "★ " : c.isNext ? "▶ " : ""}
                          {c.name}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Reason explanation text */}
              {item.recReason && (
                <p className="text-[11px] text-muted-foreground font-medium leading-relaxed bg-secondary/20 p-2.5 rounded-lg border border-border/50">
                  💡 {item.recReason}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
