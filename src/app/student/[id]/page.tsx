import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getStudentById } from "@/repositories/student.repository";
import { getWorksheetsByGrade } from "@/repositories/worksheet.repository";
import { getStudentDomainAnalytics } from "@/repositories/analytics.repository";
import { LearningEngineCard } from "@/components/learning/LearningEngineCard";
import { ResumeSessionBanner } from "@/components/worksheet/ResumeSessionBanner";
import { 
  Award, 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  HelpCircle, 
  Sparkles, 
  TrendingUp, 
  Zap,
  Flame
} from "lucide-react";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function StudentDashboardPage({ params }: PageProps) {
  const { id } = await params;
  const [student, domainAnalytics] = await Promise.all([
    getStudentById(id),
    getStudentDomainAnalytics(id),
  ]);

  if (!student) {
    notFound();
  }

  // Fetch worksheets matched to this student's grade level
  const worksheets = await getWorksheetsByGrade(student.grade);

  // Level Math
  const XP_PER_LEVEL = 100;
  const currentXP = student.totalXP;
  const level = Math.floor(currentXP / XP_PER_LEVEL) + 1;
  const xpInLevel = currentXP % XP_PER_LEVEL;
  const progressPercent = Math.min(100, Math.floor((xpInLevel / XP_PER_LEVEL) * 100));
  const xpNeeded = XP_PER_LEVEL - xpInLevel;

  const unlockedBadges = student.badges;

  return (
    <div className="space-y-8 pb-12 animate-fade-in">
      {/* 1. Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
        {/* Ambient background decoration */}
        <div className="absolute top-0 right-0 -mt-6 -mr-6 h-36 w-36 rounded-full bg-primary/5 blur-3xl" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground font-title text-3xl font-black shadow-lg shadow-primary/20">
              {student.name[0]}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                  <Sparkles className="h-3 w-3" />
                  {student.grade}
                </span>
                {student.currentStreak > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                    <Flame className="h-3 w-3 fill-orange-500" />
                    {student.currentStreak} Day Streak!
                  </span>
                )}
              </div>
              <h1 className="text-3xl font-title font-extrabold tracking-tight">
                Hi, {student.name}!
              </h1>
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

      {/* Session Resumption Banner */}
      <ResumeSessionBanner studentId={student.id} />

      {/* 2. Learning Engine Analytics & Recommendations */}
      <section>
        <LearningEngineCard
          studentName={student.name}
          currentStreak={student.currentStreak}
          highestStreak={student.highestStreak}
          analytics={domainAnalytics as unknown as import("@/components/learning/LearningEngineCard").DomainAnalyticItem[]}
        />
      </section>

      {/* 3. Main content split layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Worksheets & History */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Active Worksheets Card */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-title font-extrabold tracking-tight flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                Your Assigned Worksheets
              </h2>
              <span className="text-xs font-bold text-muted-foreground bg-secondary px-2.5 py-1 rounded-full">
                {worksheets.length} Available
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {worksheets.map((ws) => {
                const timesCompleted = student.attempts.filter(a => a.worksheetId === ws.id).length;
                
                return (
                  <div 
                    key={ws.id}
                    className="relative flex flex-col justify-between p-5 rounded-xl border border-border bg-card shadow-sm hover:border-primary/50 transition-all group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                          {ws.subject}
                        </span>
                        {timesCompleted > 0 && (
                          <span className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                            <CheckCircle2 className="h-3 w-3" />
                            Completed ({timesCompleted}x)
                          </span>
                        )}
                      </div>
                      <h3 className="font-title font-bold text-base leading-snug group-hover:text-primary transition-colors">
                        {ws.title}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {ws.description || "Practice your skills and earn extra XP points."}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-5 pt-3 border-t border-border/50 text-[11px] font-bold">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5" />
                        {ws.questions.length} Questions
                      </span>
                      <Link
                        href={`/student/${student.id}/worksheet/${ws.id}`}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        Start Quest
                        <Zap className="h-3.5 w-3.5 fill-primary" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Attempts History Card */}
          <section className="space-y-4">
            <h2 className="text-xl font-title font-extrabold tracking-tight flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Recent Quest History
            </h2>

            {student.attempts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground text-xs font-medium">
                No worksheets completed yet. Finish a worksheet above to see your history!
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
                <div className="divide-y divide-border">
                  {student.attempts.map((attempt) => {
                    const date = new Date(attempt.completedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit"
                    });
                    const accuracy = Math.round((attempt.score / attempt.totalQuestions) * 100);
                    
                    return (
                      <div key={attempt.id} className="flex items-center justify-between p-4 text-xs font-bold hover:bg-muted/20 transition-all">
                        <div className="space-y-1">
                          <span className="font-title font-bold text-foreground text-sm block">
                            {attempt.worksheet.title}
                          </span>
                          <span className="text-[10px] text-muted-foreground font-normal flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {date}
                          </span>
                        </div>
                        <div className="text-right flex items-center gap-4">
                          <div className="text-right">
                            <span className="text-sm font-bold text-foreground block">
                              {attempt.score}/{attempt.totalQuestions} Correct
                            </span>
                            <span className={`text-[10px] ${accuracy === 100 ? "text-amber-500 font-extrabold" : "text-muted-foreground"}`}>
                              {accuracy}% Accuracy
                            </span>
                          </div>
                          <div className="h-8 w-12 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex flex-col items-center justify-center shrink-0">
                            <span className="text-[10px] leading-none font-black">XP</span>
                            <span className="text-xs font-black">+{attempt.score * 10}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Skills & Badges */}
        <div className="space-y-8">
          
          {/* Skill Progress Card */}
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
            <h2 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2 border-b border-border/80 pb-3">
              <TrendingUp className="h-5 w-5 text-primary" />
              Skill Proficiency
            </h2>
            
            {student.skillProgress.length === 0 ? (
              <div className="text-center py-4 text-xs text-muted-foreground font-medium">
                No skill progress tracked yet. Complete worksheets to level up your skills!
              </div>
            ) : (
              <div className="space-y-4">
                {student.skillProgress.map((sp) => (
                  <div key={sp.id} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-foreground">{sp.skill.name}</span>
                      <span className="text-muted-foreground">{Math.round(sp.proficiency)}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-secondary overflow-hidden border border-border/40">
                      <div 
                        className="h-full rounded-full bg-primary" 
                        style={{ width: `${sp.proficiency}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Badges Earned Card */}
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
            <h2 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2 border-b border-border/80 pb-3">
              <Award className="h-5 w-5 text-amber-500" />
              Unlocked Badges ({unlockedBadges.length})
            </h2>

            {unlockedBadges.length === 0 ? (
              <div className="text-center py-6 text-xs text-muted-foreground font-medium border border-dashed border-border rounded-lg">
                🚀 No badges unlocked yet! Keep doing worksheets to earn achievements.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {unlockedBadges.map((badge) => (
                  <div 
                    key={badge.id} 
                    className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/30 hover:border-amber-500/30 transition-all"
                  >
                    <div className="text-2xl h-10 w-10 flex items-center justify-center rounded-lg bg-card border border-border shadow-sm">
                      {badge.icon}
                    </div>
                    <div className="text-left space-y-0.5">
                      <h4 className="text-xs font-extrabold text-foreground">{badge.name}</h4>
                      <p className="text-[10px] text-muted-foreground leading-snug">{badge.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      </div>
    </div>
  );
}
