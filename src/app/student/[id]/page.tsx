import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getStudentById } from "@/repositories/student.repository";
import { getWorksheetsForStudent } from "@/repositories/worksheet.repository";
import { getLatestDraftForStudent } from "@/repositories/draft.repository";
import { getStudentSkills, toSkillChips } from "@/repositories/student-skill.repository";
import { getStudentDomainAnalytics } from "@/repositories/analytics.repository";
import { LearningEngineCard } from "@/components/learning/LearningEngineCard";
import { ResumeSessionBanner } from "@/components/worksheet/ResumeSessionBanner";
import { StudentProfileHeader } from "@/components/student/StudentProfileHeader";
import { 
  Award, 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  HelpCircle, 
  TrendingUp, 
  Zap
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

  // Fetch worksheets for this student's grade (excluding archived ones and siblings' AI worksheets)
  const [worksheets, latestDraft, studentSkills] = await Promise.all([
    getWorksheetsForStudent(student),
    getLatestDraftForStudent(student.id),
    getStudentSkills(student.id),
  ]);
  const unlockedBadges = student.badges;

  let resumeDraft = null;
  if (latestDraft) {
    let answeredCount = 0;
    try {
      const answers = JSON.parse(latestDraft.answersJson) as Record<string, unknown>;
      answeredCount = Object.values(answers).filter((v) => v !== "" && v !== null && v !== undefined).length;
    } catch {}
    const totalQuestions = latestDraft.worksheet.questions.length || 1;
    resumeDraft = {
      worksheetId: latestDraft.worksheetId,
      title: latestDraft.worksheet.title,
      progressPct: Math.min(100, Math.round((answeredCount / totalQuestions) * 100)),
      // A draft for an already-completed worksheet is a retake in progress
      isRetake: student.attempts.some((a) => a.worksheetId === latestDraft.worksheetId),
    };
  }

  return (
    <div className="space-y-8 pb-12 animate-fade-in">
      {/* 1. Header Banner with Nickname Editing */}
      <StudentProfileHeader
        studentId={student.id}
        initialName={student.name}
        grade={student.grade}
        currentStreak={student.currentStreak}
        totalXP={student.totalXP}
      />

      {/* Session Resumption Banner */}
      <ResumeSessionBanner studentId={student.id} draft={resumeDraft} />

      {/* 2. Learning Engine Analytics & Recommendations */}
      <section>
        <LearningEngineCard
          studentName={student.name}
          currentStreak={student.currentStreak}
          highestStreak={student.highestStreak}
          analytics={domainAnalytics as unknown as import("@/components/learning/LearningEngineCard").DomainAnalyticItem[]}
          skillsBySubject={toSkillChips(studentSkills)}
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

                    <div className="flex flex-wrap items-center justify-between gap-2 mt-5 pt-3 border-t border-border/50 text-[11px] font-bold">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5" />
                        {ws.questions.length} Questions
                      </span>

                      <div className="flex items-center gap-2">
                        {timesCompleted > 0 ? (
                          <>
                            <Link
                              href={`/student/${student.id}/worksheet/${ws.id}?mode=review`}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors"
                            >
                              Review Mistakes
                            </Link>
                            <Link
                              href={`/student/${student.id}/worksheet/${ws.id}?mode=retake`}
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              Retake
                              <Zap className="h-3.5 w-3.5 fill-primary" />
                            </Link>
                          </>
                        ) : (
                          <Link
                            href={`/student/${student.id}/worksheet/${ws.id}`}
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            Start Quest
                            <Zap className="h-3.5 w-3.5 fill-primary" />
                          </Link>
                        )}
                      </div>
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
                    const accuracy = attempt.totalQuestions > 0 ? Math.round((attempt.score / attempt.totalQuestions) * 100) : 0;
                    
                    return (
                      <Link
                        key={attempt.id}
                        href={`/student/${student.id}/worksheet/${attempt.worksheetId}?mode=review`}
                        className="flex items-center justify-between p-4 text-xs font-bold hover:bg-muted/30 transition-all group"
                      >
                        <div className="space-y-1">
                          <span className="font-title font-bold text-foreground text-sm block group-hover:text-primary transition-colors">
                            {attempt.worksheet.title}
                            {attempt.source === "PAPER" && (
                              <span className="ml-2 align-middle text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border">
                                📄 Paper
                              </span>
                            )}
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

                          <div className="flex items-center gap-2">
                            <div className="h-8 w-12 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex flex-col items-center justify-center shrink-0">
                              <span className="text-[10px] leading-none font-black">PTS</span>
                              <span className="text-xs font-black">{attempt.pointsEarned}</span>
                            </div>
                            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-extrabold text-primary bg-primary/10 px-2.5 py-1.5 rounded-lg border border-primary/20 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                              Review Feedback
                            </span>
                          </div>
                        </div>
                      </Link>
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
            
            {(() => {
              // Skills being worked on (with practice) and mastered skills; untouched future skills stay hidden
              const shown = studentSkills.filter((sk) => sk.status === "MASTERED" || (sk.status === "LEARNING" && (sk.isNext || sk.recentTotal > 0)));
              if (shown.length === 0) {
                return (
                  <div className="text-center py-4 text-xs text-muted-foreground font-medium">
                    No skill progress tracked yet. Complete worksheets to level up your skills!
                  </div>
                );
              }
              return (
                <div className="space-y-4">
                  {shown.map((sk) => {
                    const pct = sk.status === "MASTERED" ? 100 : sk.recentPct ?? 0;
                    return (
                      <div key={sk.id} className="space-y-1.5">
                        <div className="flex justify-between gap-2 text-xs font-bold">
                          <span className="text-foreground">
                            {sk.status === "MASTERED" ? "🏆 " : sk.focus ? "⭐ " : ""}
                            {sk.name}
                          </span>
                          <span className="text-muted-foreground shrink-0">
                            {sk.status === "MASTERED" ? "Mastered" : sk.recentTotal === 0 ? "Up next" : `${pct}%`}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-secondary overflow-hidden border border-border/40">
                          <div
                            className={`h-full rounded-full ${sk.status === "MASTERED" ? "bg-emerald-500" : "bg-primary"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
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
