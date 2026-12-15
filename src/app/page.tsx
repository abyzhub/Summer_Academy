import React from "react";
import Link from "next/link";
import { getStudents } from "@/repositories/student.repository";
import { getWorksheets } from "@/repositories/worksheet.repository";
import { getSettings } from "@/repositories/settings.repository";
import { 
  Sparkles, 
  Lock, 
  ChevronRight, 
  Award, 
  BookOpen, 
  Zap 
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [students, allWorksheets, settings] = await Promise.all([
    getStudents(),
    getWorksheets(),
    getSettings(),
  ]);

  // Color mappings for UI highlights
  const colorMap = {
    blue: {
      border: "border-blue-200 dark:border-blue-900/50",
      bg: "bg-blue-50/50 dark:bg-blue-950/20",
      accent: "text-blue-500",
      gradient: "from-blue-500 to-indigo-500",
      hover: "hover:border-blue-400 dark:hover:border-blue-700",
      shadow: "shadow-blue-100 dark:shadow-none"
    },
    violet: {
      border: "border-violet-200 dark:border-violet-900/50",
      bg: "bg-violet-50/50 dark:bg-violet-950/20",
      accent: "text-violet-500",
      gradient: "from-violet-500 to-purple-500",
      hover: "hover:border-violet-400 dark:hover:border-violet-700",
      shadow: "shadow-violet-100 dark:shadow-none"
    },
    emerald: {
      border: "border-emerald-200 dark:border-emerald-900/50",
      bg: "bg-emerald-50/50 dark:bg-emerald-950/20",
      accent: "text-emerald-500",
      gradient: "from-emerald-500 to-teal-500",
      hover: "hover:border-emerald-400 dark:hover:border-emerald-700",
      shadow: "shadow-emerald-100 dark:shadow-none"
    },
    amber: {
      border: "border-amber-200 dark:border-amber-900/50",
      bg: "bg-amber-50/50 dark:bg-amber-950/20",
      accent: "text-amber-500",
      gradient: "from-amber-500 to-orange-500",
      hover: "hover:border-amber-400 dark:hover:border-amber-700",
      shadow: "shadow-amber-100 dark:shadow-none"
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-10 sm:py-16 md:py-20 max-w-4xl mx-auto">
      {/* Hero Header */}
      <div className="text-center space-y-4 mb-12 sm:mb-16">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs font-bold text-primary animate-pulse-slow">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Local Network Classroom Edition</span>
        </div>
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-title font-extrabold tracking-tight">
          Welcome to <span className="bg-gradient-to-r from-blue-500 via-violet-500 to-purple-600 bg-clip-text text-transparent">{settings.systemName}</span>
        </h1>
        <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-xl mx-auto">
          Choose your student profile card below to view your dashboard, earn cool badges, collect XP, and complete your worksheets!
        </p>
      </div>

      {/* Student Cards Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-3xl mb-16">
        {students.length === 0 && (
          <div className="md:col-span-2 rounded-2xl border border-dashed border-border bg-card p-8 text-center space-y-2">
            <p className="font-title font-extrabold text-lg">No kids yet</p>
            <p className="text-sm text-muted-foreground">
              Parents: open <Link href="/parent" className="font-bold text-primary underline">Parent</Link> (PIN required), go to the{" "}
              <span className="font-bold">Settings &amp; Themes</span> tab and add your child to get started.
            </p>
          </div>
        )}
        {students.map((student) => {
          const colorKey = (student.theme?.primaryColor || "blue") as keyof typeof colorMap;
          const styles = colorMap[colorKey] || colorMap.blue;
          
          const level = Math.floor(student.totalXP / 100) + 1;
          const xpInLevel = student.totalXP % 100;

          // Compute live pending active tasks count
          const completedSet = new Set((student.attempts || []).map((a) => a.worksheetId));
          const gradeWorksheets = allWorksheets.filter((w) => w.gradeLevel === student.grade);
          const pendingCount = gradeWorksheets.filter((w) => !completedSet.has(w.id)).length;

          return (
            <Link
              key={student.id}
              href={`/student/${student.id}`}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border ${styles.border} ${styles.bg} p-6 sm:p-8 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${styles.shadow}`}
            >
              {/* Gradient card accent top bar */}
              <div className={`absolute top-0 left-0 right-0 h-2 bg-gradient-to-r ${styles.gradient}`} />
              
              <div className="space-y-6">
                {/* Header info */}
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <span className="text-xs font-extrabold text-muted-foreground uppercase tracking-widest">
                      {student.grade}
                    </span>
                    <h2 className="text-2xl font-title font-extrabold tracking-tight group-hover:text-primary transition-colors">
                      {student.name}
                    </h2>
                  </div>
                  
                  {/* Large avatar letter */}
                  <div className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${styles.gradient} text-white font-title text-2xl font-black shadow-md shadow-black/10`}>
                    {student.name[0]}
                  </div>
                </div>

                {/* Level / XP info */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Zap className={`h-3.5 w-3.5 ${styles.accent}`} />
                      Level {level}
                    </span>
                    <span>{student.totalXP} Total XP</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-secondary overflow-hidden border border-border/40">
                    <div 
                      className={`h-full rounded-full bg-gradient-to-r ${styles.gradient} transition-all duration-500`}
                      style={{ width: `${xpInLevel}%` }}
                    />
                  </div>
                </div>

                {/* Badges / Worksheets quick stats */}
                <div className="flex items-center gap-4 text-xs font-bold text-muted-foreground border-t border-border/60 pt-4">
                  <div className="flex items-center gap-1">
                    <Award className="h-4 w-4 text-amber-500" />
                    <span>{student.badges.length} Badges</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <span>{pendingCount} Active {pendingCount === 1 ? "Task" : "Tasks"}</span>
                  </div>
                </div>
              </div>

              {/* Entry button arrow */}
              <div className="flex items-center justify-end mt-6 text-sm font-bold text-primary gap-1 group-hover:translate-x-1 transition-all">
                <span>Enter Dashboard</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Parent portal CTA */}
      <div className="w-full max-w-md">
        <Link
          href="/parent"
          className="flex items-center justify-between p-4 rounded-xl border border-border hover:border-foreground/20 hover:bg-secondary/40 transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive border border-destructive/20">
              <Lock className="h-5 w-5" />
            </div>
            <div className="text-left">
              <h3 className="text-sm font-bold text-foreground">Parent Dashboard Gate</h3>
              <p className="text-xs text-muted-foreground">Manage tasks, worksheets, and view kids&apos; logs.</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-all" />
        </Link>
      </div>
    </div>
  );
}
