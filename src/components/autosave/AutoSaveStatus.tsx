"use client";

import React from "react";
import { Check, RefreshCw, HardDrive } from "lucide-react";

export type SaveState = "idle" | "saving" | "saved" | "local";

interface Props {
  state: SaveState;
}

export function AutoSaveStatus({ state }: Props) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/80 border border-border text-[11px] font-bold text-muted-foreground transition-all">
      {state === "saving" && (
        <>
          <RefreshCw className="h-3 w-3 animate-spin text-primary" />
          <span className="text-primary font-bold">Saving...</span>
        </>
      )}

      {state === "saved" && (
        <>
          <Check className="h-3 w-3 text-emerald-500 font-extrabold" />
          <span className="text-emerald-500 font-extrabold">✓ Saved</span>
        </>
      )}

      {state === "local" && (
        <>
          <HardDrive className="h-3 w-3 text-amber-500" />
          <span className="text-amber-500 font-bold">Saved Locally</span>
        </>
      )}

      {state === "idle" && (
        <>
          <Check className="h-3 w-3 text-muted-foreground" />
          <span>Auto-Save Ready</span>
        </>
      )}
    </div>
  );
}
