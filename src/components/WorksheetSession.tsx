"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  Zap, 
  ArrowRight, 
  ArrowLeft, 
  CheckCircle2, 
  RefreshCw, 
  Home, 
  Volume2, 
  VolumeX, 
  Sparkles,
  Trophy,
  Star,
  BookOpen,
  X,
  Monitor,
  Printer,
  PenLine
} from "lucide-react";
import { 
  WorksheetSection, 
  StudentAnswersMap, 
  SectionScore,
} from "@/types/worksheet.types";
import { SectionNavBar } from "@/components/worksheet/SectionNavBar";
import { QuestionRenderer } from "@/components/worksheet/QuestionRenderer";
import { TimerDisplay } from "@/components/worksheet/TimerDisplay";
import { AutoSaveStatus, SaveState } from "@/components/autosave/AutoSaveStatus";
import { MultiTabProtectionModal } from "@/components/autosave/MultiTabProtectionModal";
import { PaperModeSession } from "@/components/worksheet/PaperModeSession";
import { BadgeUnlockModal } from "@/components/gamification/BadgeUnlockModal";
import { triggerWorksheetConfetti } from "@/components/gamification/ConfettiEffect";
import { normalizeQuestionText, isInstructionText } from "@/lib/worksheet-normalizer";

interface WorksheetSessionProps {
  studentId: string;
  studentName: string;
  worksheetId: string;
  worksheetTitle: string;
  worksheetSubject: string;
  /** Client-safe sections (answers stripped via toPublicSections) */
  sections: WorksheetSection[];
  initialResult?: ResultData | null;
  initialAnswers?: StudentAnswersMap;
  /** Server-side draft, used to resume on another device */
  initialDraft?: { answers: StudentAnswersMap; elapsedTime: number; updatedAt: string } | null;
  /** Default for the sound toggle (parent "Enable Audio Synthesizer" setting) */
  soundDefault?: boolean;
  /** Preview mode: answers can be explored but nothing is submitted or saved */
  previewMode?: boolean;
}

interface ResultData {
  attempt: {
    id: string;
    score: number;
    totalQuestions: number;
  };
  score: number;
  totalQuestions: number;
  pointsEarned: number;
  xpAwarded?: number;
  previousXP: number;
  newXP: number;
  badgesEarnedCount: number;
  sectionScores?: SectionScore[];
  questionResults?: Record<string, { isCorrect: boolean; pointsEarned: number; feedback?: string }>;
  solutions?: Record<string, { answer: string; explanation?: string }>;
}

function isAnswered(val: unknown): boolean {
  if (val === undefined || val === null || val === "") return false;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === "object") return Object.values(val as Record<string, unknown>).some((v) => v !== undefined && v !== null && v !== "");
  return true;
}

function newSubmissionId(): string {
  // crypto.randomUUID is unavailable on plain-http LAN addresses, so fall back to a random string
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export function WorksheetSession({
  studentId,
  studentName,
  worksheetId,
  worksheetTitle,
  worksheetSubject,
  sections,
  initialResult = null,
  initialAnswers,
  initialDraft = null,
  soundDefault = true,
  previewMode = false,
}: WorksheetSessionProps) {
  const router = useRouter();
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<StudentAnswersMap>(initialAnswers || {});
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [elapsedTime, setElapsedTime] = useState(0);
  // The timer mounts only after any draft is restored, so it starts from the restored time
  const [draftRestored, setDraftRestored] = useState(false);
  // Chosen per session: on screen, or on paper (printed sheet / plain paper) with a photo at the end
  const [mode, setMode] = useState<null | "screen" | "paper-printed" | "paper-plain">(initialResult || previewMode ? "screen" : null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<ResultData | null>(initialResult || null);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(soundDefault);
  const [reviewFilter, setReviewFilter] = useState<"all" | "mistakes" | "correct">("all");

  // Multi-tab protection state
  const [isTabConflictOpen, setIsTabConflictOpen] = useState(false);

  // Badge Unlock Modal state
  const [showBadgeModal, setShowBadgeModal] = useState(false);

  const activeSection = sections[activeSectionIdx] || sections[0];
  const activeQuestions = activeSection?.questions || [];
  const currentQuestion = activeQuestions[activeQuestionIdx] || activeQuestions[0];
  const totalQuestionsAllSections = sections.reduce((acc, s) => acc + s.questions.length, 0);
  const globalQuestionIdx = sections.slice(0, activeSectionIdx).reduce((acc, s) => acc + s.questions.length, 0) + activeQuestionIdx + 1;

  const storageKey = `worksheet_draft_${studentId}_${worksheetId}`;

  // Refs so timers/unload handlers always see the latest values (no stale closures)
  const elapsedRef = useRef(0);
  const answersRef = useRef<StudentAnswersMap>(answers);
  const isDirtyRef = useRef(false);
  const isSubmittedRef = useRef(!!initialResult);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const submissionIdRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    elapsedRef.current = elapsedTime;
  }, [elapsedTime]);

  // Layer 1: Restore the newest draft (browser or server). Never overrides a submitted result.
  useEffect(() => {
    if (initialResult || previewMode) {
      setDraftRestored(true);
      return;
    }

    let localDraft: { answers?: StudentAnswersMap; elapsedTime?: number; updatedAt?: string } | null = null;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) localDraft = JSON.parse(saved);
    } catch {
      // Ignore read errors
    }

    const localTime = localDraft?.updatedAt ? Date.parse(localDraft.updatedAt) : 0;
    const serverTime = initialDraft?.updatedAt ? Date.parse(initialDraft.updatedAt) : 0;
    const newest = localDraft?.answers && localTime >= serverTime ? localDraft : initialDraft;

    if (newest?.answers) {
      setAnswers(newest.answers);
      answersRef.current = newest.answers;
      const restoredSeconds = Math.max(0, Number(newest.elapsedTime) || 0);
      setElapsedTime(restoredSeconds);
      elapsedRef.current = restoredSeconds;
      setSaveState("saved");
      // An on-screen draft in progress: continue on screen
      if (Object.keys(newest.answers).length > 0) setMode("screen");
    }
    setDraftRestored(true);
    // Only on mount / when switching worksheet
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Multiple Tab Protection via BroadcastChannel API: every tab that learns about another one is warned
  useEffect(() => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window) || previewMode) return;

    const channelName = `worksheet_session_${worksheetId}_${studentId}`;
    const channel = new BroadcastChannel(channelName);

    // Announce tab presence
    if (!isSubmittedRef.current) channel.postMessage({ type: "PING_SESSION" });

    channel.onmessage = (event) => {
      // A tab showing results is no longer editing, so it doesn't count as a conflict
      if (isSubmittedRef.current) return;
      if (event.data?.type === "PING_SESSION") {
        channel.postMessage({ type: "SESSION_EXISTS" });
        setIsTabConflictOpen(true);
      } else if (event.data?.type === "SESSION_EXISTS") {
        setIsTabConflictOpen(true);
      }
    };

    return () => {
      channel.close();
    };
  }, [worksheetId, studentId, previewMode]);

  const persistDraft = useCallback(async () => {
    if (isSubmittedRef.current || previewMode) return;
    const payload = { answers: answersRef.current, elapsedTime: elapsedRef.current };

    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...payload, updatedAt: new Date().toISOString() }));
    } catch {
      // Storage may be unavailable (private mode); the server copy still works
    }

    try {
      const res = await fetch(`/api/worksheets/${worksheetId}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, ...payload }),
      });
      if (isSubmittedRef.current) return;
      if (!res.ok) throw new Error("Draft save failed");
      isDirtyRef.current = false;
      setSaveState("saved");
    } catch {
      if (!isSubmittedRef.current) setSaveState("local");
    }
  }, [studentId, worksheetId, storageKey, previewMode]);

  // Layer 2: Debounced Server & Local Auto-Save
  const triggerAutosave = useCallback(() => {
    if (previewMode) return;
    setSaveState("saving");
    isDirtyRef.current = true;

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTimeoutRef.current = null;
      void persistDraft();
    }, 1500); // 1.5s debounced
  }, [persistDraft, previewMode]);

  // Layer 3: Browser Unload Protection (navigator.sendBeacon) for unsaved changes
  useEffect(() => {
    const handleUnload = () => {
      if (!isDirtyRef.current || isSubmittedRef.current || previewMode) return;
      const payload = JSON.stringify({ studentId, answers: answersRef.current, elapsedTime: elapsedRef.current });
      try {
        localStorage.setItem(storageKey, JSON.stringify({ answers: answersRef.current, elapsedTime: elapsedRef.current, updatedAt: new Date().toISOString() }));
      } catch {}
      navigator.sendBeacon(`/api/worksheets/${worksheetId}/draft`, new Blob([payload], { type: "application/json" }));
    };

    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [studentId, worksheetId, storageKey, previewMode]);

  // Cancel any pending autosave and release audio when leaving the page
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const handleAnswerChange = (qId: string, val: unknown) => {
    const updated = {
      ...answersRef.current,
      [qId]: val,
    };
    answersRef.current = updated;
    setAnswers(updated);
    playKeySound();
    triggerAutosave();
  };

  // Sound effects: one shared AudioContext (browsers limit how many can exist)
  const getAudioContext = (): AudioContext | null => {
    if (!audioCtxRef.current) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtxRef.current = new Ctor();
    }
    if (audioCtxRef.current.state === "suspended") void audioCtxRef.current.resume();
    return audioCtxRef.current;
  };

  const playKeySound = () => {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {}
  };

  const playSuccessSound = () => {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const playNote = (freq: number, delay: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0.1, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + duration);
      };
      playNote(523.25, 0, 0.15); // C5
      playNote(659.25, 0.12, 0.15); // E5
      playNote(783.99, 0.24, 0.15); // G5
      playNote(1046.5, 0.36, 0.35); // C6
    } catch {}
  };

  // Navigation handlers (skip over sections that have no questions)
  const handleNextQuestion = () => {
    if (activeQuestionIdx < activeQuestions.length - 1) {
      setActiveQuestionIdx((prev) => prev + 1);
      return;
    }
    for (let idx = activeSectionIdx + 1; idx < sections.length; idx++) {
      if (sections[idx].questions.length > 0) {
        setActiveSectionIdx(idx);
        setActiveQuestionIdx(0);
        return;
      }
    }
  };

  const handlePrevQuestion = () => {
    if (activeQuestionIdx > 0) {
      setActiveQuestionIdx((prev) => prev - 1);
      return;
    }
    for (let idx = activeSectionIdx - 1; idx >= 0; idx--) {
      if (sections[idx].questions.length > 0) {
        setActiveSectionIdx(idx);
        setActiveQuestionIdx(sections[idx].questions.length - 1);
        return;
      }
    }
  };

  // Submission handler
  const handleSubmit = async (paperAnswers?: StudentAnswersMap) => {
    if (isSubmitting || previewMode) return;
    if (paperAnswers) {
      answersRef.current = paperAnswers;
      setAnswers(paperAnswers);
    }
    setIsSubmitting(true);
    setError(null);

    // Stop any pending autosave so it can't recreate the draft after submitting
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }

    // Same id for retries of this submission, so the server never records it twice
    if (!submissionIdRef.current) submissionIdRef.current = newSubmissionId();

    const allQuestions = sections.flatMap((s) => s.questions);
    const submissionPayload = allQuestions.map((q) => ({
      questionId: q.id,
      value: answersRef.current[q.id] !== undefined ? answersRef.current[q.id] : "",
    }));

    try {
      const res = await fetch(`/api/worksheets/${worksheetId}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          answers: submissionPayload,
          elapsedTime: elapsedRef.current,
          submissionId: submissionIdRef.current,
          source: paperAnswers ? "PAPER" : "SCREEN",
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to submit worksheet");
      }

      const data = await res.json();
      isSubmittedRef.current = true;
      isDirtyRef.current = false;
      setResult(data);

      // Clear draft upon successful submission (the server deletes its copy in the same transaction)
      try {
        localStorage.removeItem(storageKey);
      } catch {}

      // Refresh server data and the navbar XP/level without leaving the results screen
      router.refresh();
      window.dispatchEvent(new Event("student-progress-updated"));

      // Trigger Confetti fireworks & sounds!
      triggerWorksheetConfetti();
      playSuccessSound();

      if (data.badgesEarnedCount > 0) {
        setShowBadgeModal(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetake = () => {
    isSubmittedRef.current = false;
    isDirtyRef.current = false;
    submissionIdRef.current = null;
    answersRef.current = {};
    elapsedRef.current = 0;
    setResult(null);
    setAnswers({});
    setElapsedTime(0);
    setSaveState("idle");
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    setActiveSectionIdx(0);
    setActiveQuestionIdx(0);
    setMode(null);
    // Keep the URL in retake mode so a refresh doesn't jump back to the old results
    router.replace(`/student/${studentId}/worksheet/${worksheetId}?mode=retake`);
  };

  const totalAnsweredCount = sections.flatMap((s) => s.questions).filter((q) => isAnswered(answers[q.id])).length;

  const overallProgressPct = Math.round((totalAnsweredCount / (totalQuestionsAllSections || 1)) * 100);

  // Results Screen
  if (result) {
    const accuracy = result.totalQuestions > 0 ? Math.round((result.score / result.totalQuestions) * 100) : 0;
    const prevLevel = Math.floor(result.previousXP / 100) + 1;
    const newLevel = Math.floor(result.newXP / 100) + 1;
    const levelUp = newLevel > prevLevel;

    return (
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg space-y-8 animate-scale-up relative">
        <BadgeUnlockModal
          isOpen={showBadgeModal}
          onClose={() => setShowBadgeModal(false)}
          badgeName="Quest Master"
          badgeDescription={`Completed ${worksheetTitle} with ${accuracy}% accuracy!`}
          xpEarned={result.xpAwarded ?? result.pointsEarned}
        />

        <div className="text-center space-y-3">
          <div className="relative inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            <Trophy className="h-10 w-10 text-amber-500 animate-bounce" />
            <Sparkles className="absolute -top-1 -right-1 h-5 w-5 text-amber-400 animate-spin" style={{ animationDuration: "4s" }} />
          </div>

          <h2 className="text-3xl font-title font-black tracking-tight">
            Awesome Work, {studentName}! 🎉
          </h2>
          <p className="text-muted-foreground text-sm font-medium">
            You completed <span className="font-bold text-foreground">{worksheetTitle}</span>!
          </p>
        </div>

        {/* Results stats grid */}
        <div className="grid grid-cols-3 gap-3 text-center font-bold">
          <div className="p-4 rounded-xl bg-secondary/50 border border-border">
            <span className="text-[10px] text-muted-foreground uppercase block mb-1">Score</span>
            <span className="text-xl font-black">{result.score} / {result.totalQuestions}</span>
          </div>
          <div className="p-4 rounded-xl bg-secondary/50 border border-border">
            <span className="text-[10px] text-muted-foreground uppercase block mb-1">Accuracy</span>
            <span className="text-xl font-black text-emerald-500">{accuracy}%</span>
          </div>
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 font-black">
            <span className="text-[10px] text-muted-foreground uppercase block mb-1">XP Earned</span>
            <span className="text-xl">+{result.xpAwarded ?? result.pointsEarned} XP</span>
            {result.xpAwarded !== undefined && result.xpAwarded < result.pointsEarned && (
              <span className="block text-[10px] font-bold text-muted-foreground mt-1">
                Retake bonus: beat your best score to earn more XP
              </span>
            )}
          </div>
        </div>

        {levelUp && (
          <div className="flex items-center gap-3 justify-center p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            <Zap className="h-6 w-6 fill-amber-500" />
            <div className="text-left">
              <h4 className="text-sm font-extrabold">LEVEL UP!</h4>
              <p className="text-xs">You reached Level {newLevel}! Outstanding achievement!</p>
            </div>
          </div>
        )}

        {/* Quest Review & Detailed Mistakes Breakdown */}
        <div className="space-y-5 pt-4 border-t border-border/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                Quest Review & Feedback
              </h3>
              <p className="text-xs text-muted-foreground">
                Review your answers, see correct solutions, and learn from feedback.
              </p>
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-auto bg-secondary p-1 rounded-xl border border-border/60 text-xs font-bold">
              <button
                type="button"
                onClick={() => setReviewFilter("all")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  reviewFilter === "all" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All ({result.totalQuestions})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter("mistakes")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  reviewFilter === "mistakes" ? "bg-destructive text-destructive-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Mistakes ({result.totalQuestions - result.score})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter("correct")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  reviewFilter === "correct" ? "bg-emerald-500 text-slate-950 font-extrabold shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Correct ({result.score})
              </button>
            </div>
          </div>

          {/* List of Questions with Detailed Results */}
          <div className="space-y-4">
            {(() => {
              const allFlattenedQuestions = sections.flatMap((sec) =>
                sec.questions.map((q) => ({ ...q, sectionTitle: sec.title, sectionSubject: sec.subject }))
              );

              const filtered = allFlattenedQuestions.filter((q) => {
                const qRes = result.questionResults?.[q.id];
                const isCorrect = qRes?.isCorrect || false;
                if (reviewFilter === "mistakes") return !isCorrect;
                if (reviewFilter === "correct") return isCorrect;
                return true;
              });

              if (filtered.length === 0) {
                return (
                  <div className="p-6 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground font-medium">
                    {reviewFilter === "mistakes" ? "🎉 Perfect score! No mistakes to show!" : "No questions match the selected filter."}
                  </div>
                );
              }

              return filtered.map((q) => {
                const qRes = result.questionResults?.[q.id];
                const isCorrect = qRes?.isCorrect || false;
                const solution = result.solutions?.[q.id];
                const feedback = isCorrect ? qRes?.feedback : solution?.explanation || qRes?.feedback;
                const userAns = answers[q.id];

                // Helper to format user answer string
                const formatAnswerVal = (val: unknown): string => {
                  if (val === undefined || val === null || val === "") return "(No answer submitted)";
                  if (typeof val === "object") return JSON.stringify(val, null, 1);
                  return String(val);
                };

                const findQIdx = allFlattenedQuestions.findIndex((item) => item.id === q.id) + 1;

                return (
                  <div
                    key={q.id}
                    className={`p-5 rounded-2xl border transition-all space-y-3 ${
                      isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10"
                        : "border-destructive/40 bg-destructive/5 dark:bg-destructive/10"
                    }`}
                  >
                    {/* Top status bar */}
                    <div className="flex items-start justify-between gap-3 border-b border-border/40 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold uppercase text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                          {q.sectionSubject || "General"}
                        </span>
                        <span className="text-xs font-bold text-foreground">Q{findQIdx}. {q.text}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isCorrect ? (
                          <span className="flex items-center gap-1 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-3 py-1 rounded-full border border-emerald-500/30">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            Correct (+{qRes?.pointsEarned ?? q.points} pts)
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs font-extrabold text-destructive bg-destructive/15 px-3 py-1 rounded-full border border-destructive/30">
                            <X className="h-3.5 w-3.5 text-destructive" />
                            Needs Review ({qRes?.pointsEarned ?? 0} pts)
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Submission comparison box */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                      <div className="p-3 rounded-xl bg-card border border-border/80 space-y-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block">Your Submission:</span>
                        <span className={`font-mono font-bold ${isCorrect ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                          {formatAnswerVal(userAns)}
                        </span>
                      </div>

                      {!isCorrect && (
                        <div className="p-3 rounded-xl bg-card border border-emerald-500/30 space-y-1">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">Correct Solution:</span>
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {solution?.answer || "See the explanation below."}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* AI Explanation / Feedback */}
                    {feedback && (
                      <div className="p-3.5 rounded-xl bg-card/80 border border-primary/20 space-y-1 text-xs">
                        <span className="font-extrabold text-primary flex items-center gap-1 text-[11px]">
                          <Sparkles className="h-3.5 w-3.5 text-primary" />
                          Explanation & Solution Guidance:
                        </span>
                        <p className="text-foreground/90 font-medium leading-relaxed">
                          {feedback}
                        </p>
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4 border-t border-border">
          <button
            type="button"
            onClick={handleRetake}
            className="flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary py-3 px-6 text-sm font-black transition-all active:scale-95"
          >
            <RefreshCw className="h-4 w-4 text-primary" />
            Retake Quest
          </button>

          <Link
            href={`/student/${studentId}`}
            className="flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary/95 text-primary-foreground py-3 px-8 text-sm font-black shadow-md transition-all active:scale-95"
          >
            <Home className="h-4 w-4" />
            Back to Student Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const headerBar = (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
      <div>
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-primary bg-primary/10 px-2.5 py-0.5 rounded border border-primary/20">
          {worksheetSubject}
        </span>
        <h2 className="font-title font-extrabold text-xl mt-1">{worksheetTitle}</h2>
      </div>

      <div className="flex items-center gap-3 self-end sm:self-center">
        {mode === "screen" && <AutoSaveStatus state={saveState} />}
        {draftRestored && mode !== null && <TimerDisplay onTimeChange={setElapsedTime} initialSeconds={elapsedTime} />}

        <button
          type="button"
          onClick={() => setSoundEnabled(!soundEnabled)}
          className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-secondary text-muted-foreground"
          title={soundEnabled ? "Mute audio" : "Enable audio"}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-destructive" />}
        </button>
      </div>
    </div>
  );

  // Start of a session: choose screen or paper
  if (mode === null) {
    const choices = [
      { key: "screen" as const, icon: <Monitor className="h-6 w-6" />, title: "On screen", text: "Answer each question here on the tablet." },
      { key: "paper-printed" as const, icon: <Printer className="h-6 w-6" />, title: "On paper: printed", text: "Print the worksheet, write in pen, then take a photo." },
      { key: "paper-plain" as const, icon: <PenLine className="h-6 w-6" />, title: "On paper: no printer", text: "Read questions here, write answers on any paper, then take a photo." },
    ];
    return (
      <div className="rounded-2xl border border-border bg-card shadow-lg p-5 sm:p-8 space-y-6">
        {headerBar}
        <h3 className="text-lg font-title font-extrabold text-center">How do you want to do this quest?</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {choices.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setMode(c.key)}
              className="flex flex-col items-center text-center gap-2 p-5 rounded-2xl border-2 border-border hover:border-primary hover:bg-primary/5 transition-all active:scale-95"
            >
              <span className="text-primary">{c.icon}</span>
              <span className="font-black text-sm">{c.title}</span>
              <span className="text-[11px] text-muted-foreground font-medium">{c.text}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Paper mode stays mounted while submitting so a failed submit doesn't lose the checked answers
  if (mode === "paper-printed" || mode === "paper-plain") {
    return (
      <div className="rounded-2xl border border-border bg-card shadow-lg p-5 sm:p-8 space-y-6">
        {headerBar}
        {isSubmitting && (
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin text-primary" /> Grading your quest…
          </div>
        )}
        <PaperModeSession
          studentId={studentId}
          worksheetId={worksheetId}
          sections={sections}
          printed={mode === "paper-printed"}
          isSubmitting={isSubmitting}
          error={error}
          onSubmit={(paperAnswers) => void handleSubmit(paperAnswers)}
          onSwitchToScreen={() => setMode("screen")}
        />
      </div>
    );
  }

  if (isSubmitting) {
    return (
      <div className="rounded-2xl border border-border bg-card p-12 text-center shadow-lg space-y-6">
        <RefreshCw className="mx-auto h-10 w-10 text-primary animate-spin" />
        <div className="space-y-1">
          <h3 className="font-title font-bold text-lg">Grading Your Quest...</h3>
          <p className="text-xs text-muted-foreground">Evaluating answers and computing section XP</p>
        </div>
      </div>
    );
  }

  const isFirstOverall = activeSectionIdx === 0 && activeQuestionIdx === 0;
  const isLastOverall = activeSectionIdx === sections.length - 1 && activeQuestionIdx === activeQuestions.length - 1;

  return (
    <div className="rounded-2xl border border-border bg-card shadow-lg p-5 sm:p-8 space-y-6 relative">
      {/* Multi-Tab Conflict Modal */}
      <MultiTabProtectionModal
        isOpen={isTabConflictOpen}
        onContinueHere={() => setIsTabConflictOpen(false)}
        onReturnToTab={() => router.push(`/student/${studentId}`)}
      />

      {headerBar}

      {/* Section Navigation bar */}
      <SectionNavBar
        sections={sections}
        activeSectionIdx={activeSectionIdx}
        onSelectSection={(idx) => {
          setActiveSectionIdx(idx);
          setActiveQuestionIdx(0);
        }}
        answers={answers}
      />

      {/* Challenge Star / Super Challenge Banner */}
      {activeSection.isSuperChallenge ? (
        <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center gap-2 text-purple-600 dark:text-purple-400 font-extrabold text-xs">
          <Sparkles className="h-4 w-4 text-purple-500" />
          <span>SUPER CHALLENGE SECTION: Earn Double Bonus XP for completing!</span>
        </div>
      ) : activeSection.isChallenge ? (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2 text-amber-600 dark:text-amber-400 font-extrabold text-xs">
          <Star className="h-4 w-4 fill-amber-500" />
          <span>CHALLENGE STAR SECTION: Earn Bonus XP Star Rewards!</span>
        </div>
      ) : null}

      {/* Overall Progress bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-bold text-muted-foreground">
          <span>Overall Worksheet Progress</span>
          <span>{overallProgressPct}% Completed ({totalAnsweredCount}/{totalQuestionsAllSections} questions)</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-secondary overflow-hidden border border-border/40">
          <div className="h-full bg-primary transition-all duration-300" style={{ width: `${overallProgressPct}%` }} />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-destructive/10 text-destructive border border-destructive/20 text-xs font-bold text-center">
          {error}
        </div>
      )}

      {/* Section Instructions & Passage Display */}
      {(() => {
        const rawPassage = activeSection.passage || (currentQuestion as unknown as { passage?: string })?.passage;
        const sectionInstructions = (activeSection as unknown as { instructions?: string }).instructions || (rawPassage && isInstructionText(rawPassage) ? rawPassage : null);
        const readingPassage = rawPassage && !isInstructionText(rawPassage) ? rawPassage : null;

        const secSubj = String(activeSection.subject || "");
        const wsSubj = String(worksheetSubject || "");
        const isReadingSubject =
          secSubj.includes("Comprehension") ||
          secSubj.includes("Reading") ||
          wsSubj.includes("Comprehension") ||
          wsSubj.includes("Reading");

        return (
          <>
            {sectionInstructions && (
              <div className="p-3.5 rounded-xl bg-secondary/60 border border-border/80 text-xs font-bold text-muted-foreground flex items-center gap-2 shadow-2xs">
                <BookOpen className="h-4 w-4 text-primary shrink-0" />
                <span>{sectionInstructions}</span>
              </div>
            )}

            {readingPassage && (
              <div className="p-5 rounded-2xl border border-primary/30 bg-primary/5 space-y-2 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-extrabold text-primary uppercase tracking-wider">
                  <BookOpen className="h-4 w-4 text-primary" />
                  {isReadingSubject
                    ? "Reading Comprehension Passage"
                    : `${activeSection.subject || "Section"} Context`}
                </div>
                <p className="text-sm font-medium leading-relaxed text-foreground italic border-l-2 border-primary/40 pl-3.5 py-1">
                  &quot;{readingPassage}&quot;
                </p>
              </div>
            )}
          </>
        );
      })()}

      {/* Question Card */}
      {currentQuestion ? (
        <div className="space-y-6 pt-2">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-lg sm:text-xl font-title font-extrabold text-foreground leading-snug">
              <span className="text-primary mr-2">Q{globalQuestionIdx}.</span>
              {normalizeQuestionText(currentQuestion as unknown as Record<string, unknown>)}
            </h3>
            <span className="text-xs font-extrabold text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20 shrink-0">
              {currentQuestion.points} pts
            </span>
          </div>

          <QuestionRenderer
            question={currentQuestion}
            value={answers[currentQuestion.id]}
            onChange={(val) => handleAnswerChange(currentQuestion.id, val)}
          />
        </div>
      ) : (
        <div className="py-8 text-center text-muted-foreground text-xs font-bold">
          No questions in this section.
        </div>
      )}

      {/* Bottom controls */}
      <div className="flex items-center justify-between border-t border-border/60 pt-5">
        <button
          type="button"
          onClick={handlePrevQuestion}
          disabled={isFirstOverall}
          className="flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Previous
        </button>

        <div className="flex items-center gap-1.5">
          {activeQuestions.map((_, qIdx) => {
            const isQAnswered = isAnswered(answers[activeQuestions[qIdx]?.id]);
            const isQActive = qIdx === activeQuestionIdx;
            return (
              <button
                key={qIdx}
                type="button"
                onClick={() => setActiveQuestionIdx(qIdx)}
                className={`h-2.5 w-2.5 rounded-full transition-all ${
                  isQActive
                    ? "bg-primary w-5"
                    : isQAnswered
                    ? "bg-emerald-500"
                    : "bg-secondary border border-border"
                }`}
                title={`Go to Question ${qIdx + 1}`}
              />
            );
          })}
        </div>

        {isLastOverall ? (
          previewMode ? (
            <span className="text-xs font-bold text-muted-foreground">Preview mode – submissions are disabled</span>
          ) : (
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary/95 text-primary-foreground py-2.5 px-6 text-sm font-black transition-all shadow-md active:scale-95"
          >
            Submit Quest
            <CheckCircle2 className="h-4 w-4" />
          </button>
          )
        ) : (
          <button
            type="button"
            onClick={handleNextQuestion}
            className="flex items-center gap-1 text-xs font-bold text-primary hover:underline transition-colors"
          >
            Next
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
