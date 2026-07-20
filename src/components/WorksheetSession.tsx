"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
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
  BookOpen
} from "lucide-react";
import { 
  WorksheetSection, 
  QuestionDefinition, 
  StudentAnswersMap, 
  SectionScore,
  SectionSubject 
} from "@/types/worksheet.types";
import { SectionNavBar } from "@/components/worksheet/SectionNavBar";
import { QuestionRenderer } from "@/components/worksheet/QuestionRenderer";
import { TimerDisplay } from "@/components/worksheet/TimerDisplay";
import { AutosaveIndicator, SaveStatus } from "@/components/worksheet/AutosaveIndicator";

interface WorksheetSessionProps {
  studentId: string;
  studentName: string;
  worksheetId: string;
  worksheetTitle: string;
  worksheetSubject: string;
  sections?: WorksheetSection[];
  questions?: QuestionDefinition[] | unknown[];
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
  previousXP: number;
  newXP: number;
  badgesEarnedCount: number;
  sectionScores?: SectionScore[];
  questionResults?: Record<string, { isCorrect: boolean; pointsEarned: number; feedback?: string }>;
}

export function WorksheetSession({
  studentId,
  studentName,
  worksheetId,
  worksheetTitle,
  worksheetSubject,
  sections: providedSections,
  questions: providedQuestions,
}: WorksheetSessionProps) {
  // Format section data: group questions by section if sections aren't passed
  const sections: WorksheetSection[] = React.useMemo(() => {
    if (providedSections && providedSections.length > 0) {
      return providedSections;
    }
    return [
      {
        id: "sec_default",
        title: "Questions",
        subject: (worksheetSubject as SectionSubject) || "Maths",
        questions: (providedQuestions || []) as QuestionDefinition[],
      },
    ];
  }, [providedSections, providedQuestions, worksheetSubject]);

  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<StudentAnswersMap>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedTime, setLastSavedTime] = useState<string | undefined>();
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<ResultData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const activeSection = sections[activeSectionIdx] || sections[0];
  const activeQuestions = activeSection?.questions || [];
  const currentQuestion = activeQuestions[activeQuestionIdx] || activeQuestions[0];

  const totalQuestionsAllSections = sections.reduce((acc, s) => acc + s.questions.length, 0);

  // Restore saved draft from localStorage on initial render
  useEffect(() => {
    try {
      const storageKey = `worksheet_draft_${studentId}_${worksheetId}`;
      const savedDraft = localStorage.getItem(storageKey);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        if (parsed.answers) {
          setAnswers(parsed.answers);
          setSaveStatus("saved");
          setLastSavedTime("Restored draft");
        }
      }
    } catch {
      // Ignore localStorage read error
    }
  }, [studentId, worksheetId]);

  // Debounced Autosave function (saves to localStorage and sends draft POST to API)
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const triggerAutosave = useCallback(
    (updatedAnswers: StudentAnswersMap) => {
      setSaveStatus("saving");

      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

      saveTimeoutRef.current = setTimeout(async () => {
        try {
          // 1. Save locally
          const storageKey = `worksheet_draft_${studentId}_${worksheetId}`;
          localStorage.setItem(
            storageKey,
            JSON.stringify({ answers: updatedAnswers, elapsedTime, updatedAt: new Date().toISOString() })
          );

          // 2. Post draft to backend API
          await fetch(`/api/worksheets/${worksheetId}/draft`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ studentId, answers: updatedAnswers, elapsedTime }),
          });

          const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          setLastSavedTime(timeStr);
          setSaveStatus("saved");
        } catch {
          setSaveStatus("error");
        }
      }, 500);
    },
    [studentId, worksheetId, elapsedTime]
  );

  const handleAnswerChange = (qId: string, val: unknown) => {
    const updated = {
      ...answers,
      [qId]: val,
    };
    setAnswers(updated);
    playKeySound();
    triggerAutosave(updated);
  };

  // Sound effects
  const playKeySound = () => {
    if (!soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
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
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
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

  // Navigation handlers
  const handleNextQuestion = () => {
    if (activeQuestionIdx < activeQuestions.length - 1) {
      setActiveQuestionIdx((prev) => prev + 1);
    } else if (activeSectionIdx < sections.length - 1) {
      setActiveSectionIdx((prev) => prev + 1);
      setActiveQuestionIdx(0);
    }
  };

  const handlePrevQuestion = () => {
    if (activeQuestionIdx > 0) {
      setActiveQuestionIdx((prev) => prev - 1);
    } else if (activeSectionIdx > 0) {
      const prevSecIdx = activeSectionIdx - 1;
      setActiveSectionIdx(prevSecIdx);
      setActiveQuestionIdx(sections[prevSecIdx].questions.length - 1);
    }
  };

  // Submission handler
  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    // Collect all answers
    const allQuestions = sections.flatMap((s) => s.questions);
    const submissionPayload = allQuestions.map((q) => ({
      questionId: q.id,
      value: answers[q.id] !== undefined ? answers[q.id] : "",
    }));

    try {
      const res = await fetch(`/api/worksheets/${worksheetId}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          answers: submissionPayload,
          elapsedTime,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to submit worksheet");
      }

      const data = await res.json();
      setResult(data);

      // Clear local storage draft upon success
      try {
        localStorage.removeItem(`worksheet_draft_${studentId}_${worksheetId}`);
      } catch {}

      playSuccessSound();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Progress Calculations
  const totalAnsweredCount = sections.flatMap((s) => s.questions).filter((q) => {
    const val = answers[q.id];
    if (val === undefined || val === null || val === "") return false;
    if (typeof val === "object" && Object.keys(val).length === 0) return false;
    if (Array.isArray(val) && val.length === 0) return false;
    return true;
  }).length;

  const overallProgressPct = Math.round((totalAnsweredCount / (totalQuestionsAllSections || 1)) * 100);

  // Results Screen
  if (result) {
    const accuracy = Math.round((result.score / result.totalQuestions) * 100);
    const prevLevel = Math.floor(result.previousXP / 100) + 1;
    const newLevel = Math.floor(result.newXP / 100) + 1;
    const levelUp = newLevel > prevLevel;

    return (
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg space-y-8 animate-scale-up">
        <div className="text-center space-y-3">
          <div className="relative inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            <Trophy className="h-10 w-10 text-amber-500 animate-pulse" />
            <Sparkles className="absolute -top-1 -right-1 h-5 w-5 text-amber-400 animate-spin" style={{ animationDuration: "4s" }} />
          </div>

          <h2 className="text-3xl font-title font-extrabold tracking-tight">
            Great Work, {studentName}!
          </h2>
          <p className="text-muted-foreground text-sm">
            You completed <span className="font-bold text-foreground">{worksheetTitle}</span>!
          </p>
        </div>

        {/* Results stats grid */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-4 rounded-xl bg-secondary/50 border border-border">
            <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Score</span>
            <span className="text-xl font-black">{result.score} / {result.totalQuestions}</span>
          </div>
          <div className="p-4 rounded-xl bg-secondary/50 border border-border">
            <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Accuracy</span>
            <span className="text-xl font-black text-emerald-500">{accuracy}%</span>
          </div>
          <div className="p-4 rounded-xl bg-secondary/50 border border-border font-black text-primary">
            <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">XP Earned</span>
            <span className="text-xl">+{result.pointsEarned}</span>
          </div>
        </div>

        {levelUp && (
          <div className="flex items-center gap-3 justify-center p-4 rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            <Zap className="h-6 w-6 fill-amber-500" />
            <div className="text-left">
              <h4 className="text-sm font-extrabold">LEVEL UP!</h4>
              <p className="text-xs">You reached Level {newLevel}! Outstanding achievement!</p>
            </div>
          </div>
        )}

        {/* Section Score Breakdown */}
        {result.sectionScores && result.sectionScores.length > 0 && (
          <div className="space-y-3 border-t border-border pt-5">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              Section Breakdown
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {result.sectionScores.map((ss) => (
                <div key={ss.sectionId} className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/20 text-xs font-bold">
                  <span>{ss.title}</span>
                  <span className="text-emerald-500 font-mono">{ss.score}/{ss.totalQuestions} ({ss.pointsEarned} pts)</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-4 pt-4 border-t border-border">
          <Link
            href={`/student/${studentId}`}
            className="flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary/95 text-primary-foreground py-2.5 px-6 text-sm font-bold shadow-md transition-all"
          >
            <Home className="h-4 w-4" />
            Back to Student Dashboard
          </Link>
        </div>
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
    <div className="rounded-2xl border border-border bg-card shadow-lg p-5 sm:p-8 space-y-6">
      {/* Header bar: Title, Sound, Timer, Autosave Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
            {worksheetSubject}
          </span>
          <h2 className="font-title font-extrabold text-xl mt-1">{worksheetTitle}</h2>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-center">
          <AutosaveIndicator status={saveStatus} lastSavedTime={lastSavedTime} />
          <TimerDisplay onTimeChange={setElapsedTime} />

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

      {/* 8-Section Navigation bar */}
      <SectionNavBar
        sections={sections}
        activeSectionIdx={activeSectionIdx}
        onSelectSection={(idx) => {
          setActiveSectionIdx(idx);
          setActiveQuestionIdx(0);
        }}
        answers={answers}
      />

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

      {/* Section Passage Context (if Comprehension) */}
      {activeSection.passage && (
        <div className="p-5 rounded-xl border border-primary/20 bg-primary/5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-primary uppercase tracking-wider">
            <BookOpen className="h-4 w-4" />
            Reading Passage
          </div>
          <p className="text-sm font-medium leading-relaxed text-foreground italic">
            &quot;{activeSection.passage}&quot;
          </p>
        </div>
      )}

      {/* Question Card */}
      {currentQuestion ? (
        <div className="space-y-6 pt-2">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-lg sm:text-xl font-title font-extrabold text-foreground leading-snug">
              <span className="text-primary mr-2">Q{activeQuestionIdx + 1}.</span>
              {currentQuestion.text}
            </h3>
            <span className="text-xs font-extrabold text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20 shrink-0">
              {currentQuestion.points} pts
            </span>
          </div>

          {/* Dynamic Question Renderer */}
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

      {/* Bottom controls & question switcher */}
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
            const isQAnswered = answers[activeQuestions[qIdx]?.id] !== undefined;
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
          <button
            type="button"
            onClick={handleSubmit}
            className="flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary/95 text-primary-foreground py-2.5 px-6 text-sm font-black transition-all shadow-md"
          >
            Submit Quest
            <CheckCircle2 className="h-4 w-4" />
          </button>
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
