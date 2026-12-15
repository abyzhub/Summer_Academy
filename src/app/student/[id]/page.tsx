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
import { StudentTabs, type StudentTabKey } from "@/components/student/StudentTabs";
import { 
  Award, 
  Clock, 
  HelpCircle, 
  TrendingUp, 
  Zap
} from "lucide-react";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}


export default async function StudentDashboardPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const tab: StudentTabKey = tabParam === "done" || tabParam === "progress" ? tabParam : "todo";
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

  // Pending = never attempted. Done = one row per worksheet, showing its most recent attempt.
  const completedIds = new Set(student.attempts.map((a) => a.worksheetId));
  const pendingWorksheets = worksheets.filter((ws) => !completedIds.has(ws.id));
  const activeWorksheetIds = new Set(worksheets.map((w) => w.id));
  const latestByWorksheet = new Map<string, (typeof student.attempts)[number]>();
  const attemptCounts = new Map<string, number>();
  for (const a of student.attempts) {
    // attempts are ordered newest first, so the first one seen is the latest
    if (!latestByWorksheet.has(a.worksheetId)) latestByWorksheet.set(a.worksheetId, a);
    attemptCounts.set(a.worksheetId, (attemptCounts.get(a.worksheetId) ?? 0) + 1);
  }
  const doneRows = [...latestByWorksheet.values()];

  const tabs: { key: StudentTabKey; label: string; icon: string; count?: number }[] = [
    { key: "todo", label: "To Do", icon: "📝", count: pendingWorksheets.length },
    { key: "done", label: "Done", icon: "✅", count: doneRows.length },
    { key: "progress", label: "My Progress", icon: "🏆" },
  ];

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

      <StudentTabs
        tabs={tabs}
        initialTab={tab}
        panels={{
          todo: (
              <section className="space-y-4">
          {pendingWorksheets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center space-y-2">
              <p className="text-3xl">🎉</p>
              <p className="font-title font-extrabold text-lg">All caught up!</p>
              <p className="text-sm text-muted-foreground">
                No pending worksheets. Look back at your{" "}
                <Link href={`/student/${student.id}?tab=done`} className="font-bold text-primary underline">
                  finished work
                </Link>{" "}
                or ask a parent for new ones.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {pendingWorksheets.map((ws) => (
                <div
                  key={ws.id}
                  className="relative flex flex-col justify-between p-5 rounded-xl border border-border bg-card shadow-sm hover:border-primary/50 transition-all group"
                >
                  <div className="space-y-3">
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                      {ws.subject}
                    </span>
                    <h3 className="font-title font-bold text-base leading-snug group-hover:text-primary transition-colors">{ws.title}</h3>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {ws.description || "Practice your skills and earn extra XP points."}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-5 pt-3 border-t border-border/50 text-[11px] font-bold">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <HelpCircle className="h-3.5 w-3.5" />
                      {ws.questions.length} Questions
                    </span>
                    <Link
                      href={`/student/${student.id}/worksheet/${ws.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                    >
                      Start Quest
                      <Zap className="h-3.5 w-3.5 fill-current" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
          ),
          done: (
              <section className="space-y-4">
          {doneRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground text-sm font-medium">
              Nothing finished yet. Complete a worksheet in{" "}
              <Link href={`/student/${student.id}?tab=todo`} className="font-bold text-primary underline">To Do</Link>{" "}
              and it will show up here!
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm divide-y divide-border">
              {doneRows.map((attempt) => {
                const date = new Date(attempt.completedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });
                const accuracy = attempt.totalQuestions > 0 ? Math.round((attempt.score / attempt.totalQuestions) * 100) : 0;
                const times = attemptCounts.get(attempt.worksheetId) ?? 1;
                return (
                  <div key={attempt.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
                    <div className="space-y-1 min-w-0">
                      <span className="font-title font-bold text-foreground text-sm block truncate">
                        {attempt.worksheet.title}
                        {attempt.source === "PAPER" && (
                          <span className="ml-2 align-middle text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border">
                            📄 Paper
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {date}
                        {times > 1 && <span> · done {times}x</span>}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-bold">
                      <div className="text-right">
                        <span className="text-sm font-bold text-foreground block">
                          {attempt.score}/{attempt.totalQuestions} Correct
                        </span>
                        <span className={`text-[10px] ${accuracy === 100 ? "text-amber-500 font-extrabold" : "text-muted-foreground"}`}>
                          {accuracy}% Accuracy
                        </span>
                      </div>
                      <div className="h-8 w-12 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[10px] leading-none font-black">PTS</span>
                        <span className="text-xs font-black">{attempt.pointsEarned}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/student/${student.id}/worksheet/${attempt.worksheetId}?mode=review`}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors"
                        >
                          Review
                        </Link>
                        {activeWorksheetIds.has(attempt.worksheetId) && (
                          <Link
                            href={`/student/${student.id}/worksheet/${attempt.worksheetId}?mode=retake`}
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            Retake
                            <Zap className="h-3.5 w-3.5 fill-primary" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
          ),
          progress: (
              <div className="space-y-8">
          <section>
            <LearningEngineCard
              studentName={student.name}
              currentStreak={student.currentStreak}
              highestStreak={student.highestStreak}
              analytics={domainAnalytics as unknown as import("@/components/learning/LearningEngineCard").DomainAnalyticItem[]}
              skillsBySubject={toSkillChips(studentSkills)}
            />
          </section>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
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
          ),
        }}
      />
    </div>
  );
}
