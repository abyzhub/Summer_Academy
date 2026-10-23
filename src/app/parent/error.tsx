"use client";

import React from "react";
import Link from "next/link";
import { RefreshCw, Home } from "lucide-react";

export default function ParentErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="bg-card border-2 border-destructive/30 max-w-md w-full rounded-3xl p-6 sm:p-8 text-center space-y-6 shadow-xl animate-fade-in">
        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-destructive/10 text-destructive border border-destructive/20">
            Parent dashboard error
          </span>
          <h1 className="text-2xl font-title font-black text-foreground">Something went wrong loading the dashboard</h1>
          <p className="text-xs text-muted-foreground font-medium break-words">
            {error.message || "An unexpected error occurred."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-black text-xs shadow-md transition-all active:scale-95"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>

          <Link
            href="/"
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-border bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs transition-all"
          >
            <Home className="h-4 w-4" />
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
