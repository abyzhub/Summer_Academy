import React from "react";

export default function StudentDashboardLoading() {
  return (
    <div className="space-y-8 py-8 animate-pulse">
      {/* Header Banner Skeleton */}
      <div className="h-36 w-full rounded-2xl bg-secondary/50 border border-border/50" />

      {/* Analytics Skeleton */}
      <div className="h-48 w-full rounded-2xl bg-secondary/40 border border-border/40" />

      {/* Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="h-64 rounded-2xl bg-secondary/30 border border-border/30" />
        <div className="h-64 rounded-2xl bg-secondary/30 border border-border/30" />
      </div>
    </div>
  );
}
