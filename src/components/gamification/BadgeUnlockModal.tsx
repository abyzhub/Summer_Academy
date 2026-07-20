"use client";

import React from "react";
import { Award, Sparkles, Check } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  badgeName?: string;
  badgeDescription?: string;
  badgeIcon?: string;
  xpEarned?: number;
}

export function BadgeUnlockModal({
  isOpen,
  onClose,
  badgeName = "Math Master",
  badgeDescription = "Completed 5 math worksheets with 100% accuracy!",
  badgeIcon = "🏆",
  xpEarned = 50,
}: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="bg-card border-2 border-amber-500/40 w-full max-w-md rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-6 relative overflow-hidden">
        {/* Glow background accent */}
        <div className="absolute -top-16 -left-16 w-40 h-40 bg-amber-500/20 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -right-16 w-40 h-40 bg-primary/20 rounded-full blur-2xl pointer-events-none" />

        {/* Header Badge & Icon */}
        <div className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-amber-500/10 border-2 border-amber-500/30 text-5xl shadow-inner animate-bounce">
          <span>{badgeIcon}</span>
          <div className="absolute -top-2 -right-2 bg-amber-500 text-slate-950 p-1.5 rounded-full shadow-md">
            <Sparkles className="h-4 w-4" />
          </div>
        </div>

        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-widest bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30">
            NEW BADGE UNLOCKED!
          </span>
          <h2 className="text-2xl font-title font-black tracking-tight text-foreground">{badgeName}</h2>
          <p className="text-xs text-muted-foreground font-semibold px-4">{badgeDescription}</p>
        </div>

        {/* XP Reward Card */}
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center gap-2 text-amber-600 dark:text-amber-400 font-black text-sm">
          <Award className="h-5 w-5" />
          <span>+{xpEarned} Bonus XP Earned!</span>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-sm shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
        >
          <Check className="h-5 w-5" />
          Awesome! Continue Quest
        </button>
      </div>
    </div>
  );
}
