"use client";

import React from "react";
import { Save, Check, RefreshCw, AlertCircle } from "lucide-react";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface Props {
  status: SaveStatus;
  lastSavedTime?: string;
}

export function AutosaveIndicator({ status, lastSavedTime }: Props) {
  if (status === "saving") {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
        <RefreshCw className="h-3 w-3 animate-spin" />
        <span>Autosaving...</span>
      </div>
    );
  }

  if (status === "saved") {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
        <Check className="h-3 w-3 text-emerald-500" />
        <span>Autosaved{lastSavedTime ? ` at ${lastSavedTime}` : ""}</span>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-destructive/10 text-destructive border border-destructive/20">
        <AlertCircle className="h-3 w-3" />
        <span>Offline save</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-muted-foreground bg-secondary/30">
      <Save className="h-3 w-3" />
      <span>Autosave ready</span>
    </div>
  );
}
