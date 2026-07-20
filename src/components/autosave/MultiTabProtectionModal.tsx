"use client";

import React from "react";
import { AlertTriangle, ExternalLink, Check } from "lucide-react";

interface Props {
  isOpen: boolean;
  onContinueHere: () => void;
  onReturnToTab: () => void;
}

export function MultiTabProtectionModal({ isOpen, onContinueHere, onReturnToTab }: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fade-in">
      <div className="bg-card border-2 border-amber-500/40 w-full max-w-md rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/30">
          <AlertTriangle className="h-8 w-8" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-title font-extrabold tracking-tight">Worksheet Open in Another Tab</h2>
          <p className="text-xs text-muted-foreground font-medium">
            This worksheet is already active in another browser tab. Editing in multiple tabs at the same time can cause progress conflicts.
          </p>
        </div>

        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={onContinueHere}
            className="w-full py-3 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-black text-xs shadow-md transition-all flex items-center justify-center gap-2"
          >
            <Check className="h-4 w-4" />
            Continue in This Tab
          </button>

          <button
            type="button"
            onClick={onReturnToTab}
            className="w-full py-3 rounded-xl border border-border bg-secondary/40 hover:bg-secondary text-foreground font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <ExternalLink className="h-4 w-4 text-muted-foreground" />
            Close This Tab & Return to Existing Tab
          </button>
        </div>
      </div>
    </div>
  );
}
