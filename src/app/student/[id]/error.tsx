"use client";

import React from "react";
import Link from "next/link";
import { RefreshCw, Home } from "lucide-react";

export default function StudentErrorBoundary({
  _error,
  reset,
}: {
  _error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="bg-card border-2 border-primary/30 max-w-md w-full rounded-3xl p-6 sm:p-8 text-center space-y-6 shadow-xl animate-fade-in">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-500/10 text-amber-500 border border-amber-500/20 text-4xl shadow-inner">
          <span>🤖</span>
        </div>

        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-500 border border-amber-500/20">
            OOPS! A SMALL BUMP IN THE ROAD
          </span>
          <h1 className="text-2xl font-title font-black text-foreground">Don&apos;t Worry, Your Work is Safe!</h1>
          <p className="text-xs text-muted-foreground font-medium">
            We ran into a little issue loading this page. All your answers are saved safely in your browser!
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
