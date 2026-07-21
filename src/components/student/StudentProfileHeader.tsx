"use client";

import React, { useState } from "react";
import { Edit3, Sparkles, Flame, Zap, Check, X, Smile } from "lucide-react";

interface Props {
  studentId: string;
  initialName: string;
  grade: string;
  currentStreak: number;
  totalXP: number;
}

export function StudentProfileHeader({
  studentId,
  initialName,
  grade,
  currentStreak,
  totalXP,
}: Props) {
  const [name, setName] = useState(initialName);
  const [isEditing, setIsEditing] = useState(false);
  const [nameInput, setNameInput] = useState(initialName);
  const [isSaving, setIsSaving] = useState(false);

  // Level Math
  const XP_PER_LEVEL = 100;
  const level = Math.floor(totalXP / XP_PER_LEVEL) + 1;
  const xpInLevel = totalXP % XP_PER_LEVEL;
  const progressPercent = Math.min(100, Math.floor((xpInLevel / XP_PER_LEVEL) * 100));
  const xpNeeded = XP_PER_LEVEL - xpInLevel;

  const funSuggestions = ["Captain Spark", "Dr. Quiz", "Super Explorer", "Star Cadet", "Professor Brains"];

  const handleSaveName = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!nameInput.trim()) return;

    setIsSaving(true);
    try {
      const res = await fetch(`/api/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nameInput.trim() }),
      });

      if (res.ok) {
        setName(nameInput.trim());
        setIsEditing(false);
      }
    } catch (err) {
      console.error("Failed to update nickname:", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
      {/* Ambient background decoration */}
      <div className="absolute top-0 right-0 -mt-6 -mr-6 h-36 w-36 rounded-full bg-primary/5 blur-3xl" />

      {/* Edit Nickname Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-card border-2 border-primary/30 w-full max-w-md rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20">
              <Smile className="h-7 w-7" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-title font-extrabold tracking-tight">Choose Your Hero Nickname</h3>
              <p className="text-xs text-muted-foreground font-medium">Type a cool nickname or pick one of the fun suggestions!</p>
            </div>

            <form onSubmit={handleSaveName} className="space-y-4">
              <input
                type="text"
                required
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter your nickname..."
                className="w-full p-3 rounded-xl border border-border bg-background text-sm font-bold text-center outline-none focus:border-primary"
              />

              {/* Quick Suggestions */}
              <div className="space-y-1.5 text-left">
                <span className="text-[10px] font-extrabold uppercase text-muted-foreground">Fun Ideas:</span>
                <div className="flex flex-wrap gap-1.5">
                  {funSuggestions.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setNameInput(sug)}
                      className="px-2.5 py-1 rounded-lg bg-secondary hover:bg-secondary/80 text-foreground text-xs font-extrabold border border-border/60 transition-all"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 py-3 rounded-xl border border-border bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving || !nameInput.trim()}
                  className="flex-1 py-3 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-black text-xs shadow-md transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {isSaving ? "Saving..." : "Save Nickname"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground font-title text-3xl font-black shadow-lg shadow-primary/20 shrink-0">
            {name[0]}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                <Sparkles className="h-3 w-3" />
                {grade}
              </span>
              {currentStreak > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                  <Flame className="h-3 w-3 fill-orange-500" />
                  {currentStreak} Day Streak!
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-title font-extrabold tracking-tight">
                Hi, {name}!
              </h1>
              <button
                type="button"
                onClick={() => {
                  setNameInput(name);
                  setIsEditing(true);
                }}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                title="Change Nickname"
              >
                <Edit3 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Level Progress Indicator */}
        <div className="flex-1 max-w-md w-full space-y-2 md:border-l md:border-border/80 md:pl-8">
          <div className="flex items-center justify-between font-bold text-xs">
            <span className="flex items-center gap-1 text-primary">
              <Zap className="h-4 w-4 fill-primary" />
              Level {level}
            </span>
            <span className="text-muted-foreground">{xpInLevel} / {XP_PER_LEVEL} XP</span>
          </div>
          <div className="h-3 w-full rounded-full bg-secondary overflow-hidden border border-border/50">
            <div 
              className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground font-bold">
            🚀 Earn {xpNeeded} more XP to reach Level {level + 1}!
          </p>
        </div>
      </div>
    </div>
  );
}
