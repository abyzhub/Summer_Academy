"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Play, RotateCcw } from "lucide-react";

interface Props {
  studentId: string;
}

export function ResumeSessionBanner({ studentId }: Props) {
  const [activeDraft, setActiveDraft] = useState<{
    worksheetId: string;
    title: string;
    progressPct: number;
    updatedAt?: string;
  } | null>(null);

  useEffect(() => {
    try {
      // Find any draft key matching worksheet_draft_${studentId}_*
      const prefix = `worksheet_draft_${studentId}_`;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            const worksheetId = key.replace(prefix, "");
            const answers = parsed.answers || {};
            const totalKeys = Object.keys(answers).length;
            const progressPct = Math.min(95, Math.max(15, totalKeys * 20));

            setActiveDraft({
              worksheetId,
              title: parsed.title || "Previous Active Quest",
              progressPct,
              updatedAt: parsed.updatedAt,
            });
            break;
          }
        }
      }
    } catch {
      // Ignore read error
    }
  }, [studentId]);

  if (!activeDraft) return null;

  return (
    <div className="p-5 rounded-2xl border-2 border-primary/40 bg-gradient-to-r from-primary/10 via-primary/5 to-card shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-scale-up">
      <div className="flex items-center gap-4">
        <div className="h-12 w-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black shadow-md shrink-0">
          <RotateCcw className="h-6 w-6 animate-spin" style={{ animationDuration: "12s" }} />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-primary/20 text-primary border border-primary/30">
              UNFINISHED QUEST DRAFT
            </span>
            <span className="text-xs font-extrabold text-emerald-500">Progress: {activeDraft.progressPct}%</span>
          </div>
          <h3 className="text-base font-title font-extrabold text-foreground">Continue Previous Worksheet</h3>
          <p className="text-xs text-muted-foreground font-medium">Resume right where you left off with timer and answers restored!</p>
        </div>
      </div>

      <Link
        href={`/student/${studentId}/worksheet/${activeDraft.worksheetId}`}
        className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-black text-xs shadow-md transition-all active:scale-95 shrink-0"
      >
        <Play className="h-4 w-4 fill-primary-foreground" />
        Resume Quest
      </Link>
    </div>
  );
}
