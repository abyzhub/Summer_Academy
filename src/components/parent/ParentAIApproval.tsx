"use client";

import React, { useState, useEffect } from "react";
import { 
  Sparkles, 
  Check, 
  X, 
  FileCode, 
  Key, 
  BookOpen, 
  HelpCircle, 
  RefreshCw,
  Eye
} from "lucide-react";

import { normalizeSection } from "@/lib/worksheet-normalizer";

export interface AIWorksheetItem {
  id: string;
  studentId: string;
  student?: { name: string; grade: string };
  title: string;
  description: string;
  gradeLevel: string;
  subject: string;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  htmlContent: string;
  jsonDefinition: string;
  answerKey: string;
  rubric: string;
  explanation: string;
  createdAt: string;
}

interface Props {
  students: Array<{ id: string; name: string; grade: string }>;
}

function safeParseObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** Defence in depth for AI-generated preview HTML (new records are escaped at generation time). */
function sanitizePreviewHtml(html: string): string {
  return (html || "")
    .replace(/<\s*(script|iframe|object|embed|style)[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|iframe|object|embed|style)[^>]*>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, "$1=\"#\"");
}

export function ParentAIApproval({ students }: Props) {
  const [aiWorksheets, setAiWorksheets] = useState<AIWorksheetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingForStudentId, setGeneratingForStudentId] = useState<string | null>(null);
  const [activePreviewTabMap, setActivePreviewTabMap] = useState<Record<string, "questions" | "html" | "answerKey" | "rubric" | "explanation">>({});
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchAIWorksheets = async () => {
    try {
      const res = await fetch("/api/parent/ai-approval");
      if (res.ok) {
        const data = await res.json();
        setAiWorksheets(data);
      }
    } catch (err) {
      console.error("Failed to fetch AI worksheets:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAIWorksheets();
  }, []);

  const handleGenerateAI = async (studentId: string) => {
    setGeneratingForStudentId(studentId);
    setActionMessage(null);

    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "AI Generation failed");
      }

      const data = await res.json();
      setActionMessage({ type: "success", text: `Generated "${data.worksheetTitle}"! Awaiting approval.` });
      await fetchAIWorksheets();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error generating AI worksheet";
      setActionMessage({ type: "error", text: msg });
    } finally {
      setGeneratingForStudentId(null);
    }
  };

  const handleApprovalAction = async (aiWorksheetId: string, action: "APPROVED" | "REJECTED") => {
    setActionMessage(null);
    try {
      const res = await fetch("/api/parent/ai-approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiWorksheetId, action }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Approval action failed");
      }

      setActionMessage({
        type: "success",
        text: action === "APPROVED" ? "Worksheet APPROVED and assigned to student!" : "Worksheet REJECTED.",
      });

      await fetchAIWorksheets();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error updating approval";
      setActionMessage({ type: "error", text: msg });
    }
  };

  const pendingWorksheets = aiWorksheets.filter((w) => w.status === "PENDING_APPROVAL");

  return (
    <div className="space-y-6">
      {/* 1. Header & AI Generator Controls */}
      <div className="p-6 rounded-2xl border border-primary/20 bg-card shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 flex items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-inner">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-title font-extrabold tracking-tight">AI Worksheet Generator & Approval</h2>
              <p className="text-xs text-muted-foreground">
                Transform Learning Engine recommendations into AI-generated lesson plans and interactive worksheets.
              </p>
            </div>
          </div>
        </div>

        {actionMessage && (
          <div className={`p-3 rounded-lg text-xs font-bold text-center ${
            actionMessage.type === "success" ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" : "bg-destructive/10 text-destructive border border-destructive/20"
          }`}>
            {actionMessage.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border/60">
          <span className="text-xs font-bold text-muted-foreground">Generate AI Quest For:</span>
          {students.map((student) => {
            const isGenerating = generatingForStudentId === student.id;
            return (
              <button
                key={student.id}
                type="button"
                disabled={isGenerating}
                onClick={() => handleGenerateAI(student.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-extrabold shadow-sm transition-all disabled:opacity-50"
              >
                {isGenerating ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>Generate for {student.name} ({student.grade})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Pending Approvals Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2">
            <Eye className="h-5 w-5 text-amber-500" />
            Pending Approval ({pendingWorksheets.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-muted-foreground font-bold">
            <RefreshCw className="mx-auto h-6 w-6 animate-spin mb-2 text-primary" />
            Loading AI worksheets...
          </div>
        ) : pendingWorksheets.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground font-medium">
            No worksheets pending approval. Click a button above to generate a new AI adaptive quest!
          </div>
        ) : (
          <div className="space-y-6">
            {pendingWorksheets.map((ws) => {
              const previewTab = activePreviewTabMap[ws.id] || "questions";
              // One corrupt record must not crash the whole dashboard
              const answerKeyObj = safeParseObject(ws.answerKey);
              const rubricObj = safeParseObject(ws.rubric);
              const explanationObj = safeParseObject(ws.explanation);
              const jsonPayload = safeParseObject(ws.jsonDefinition);

              const rawSections = Array.isArray(jsonPayload.sections) ? (jsonPayload.sections as Record<string, unknown>[]) : [];
              const sections = rawSections.map((s) => normalizeSection(s, answerKeyObj));
              const totalQuestionsCount = sections.reduce((acc: number, s: Record<string, unknown>) => {
                const qList = (s.questions as unknown[]) || [];
                return acc + qList.length;
              }, 0);

              let globalQCounter = 0;

              return (
                <div key={ws.id} className="rounded-2xl border border-amber-500/30 bg-card p-6 shadow-md space-y-5">
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                          PENDING APPROVAL
                        </span>
                        <span className="text-xs font-extrabold text-primary">{ws.student?.name} ({ws.gradeLevel})</span>
                      </div>
                      <h3 className="text-xl font-title font-extrabold mt-1">{ws.title}</h3>
                      <p className="text-xs text-muted-foreground">{ws.description}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleApprovalAction(ws.id, "REJECTED")}
                        className="flex items-center gap-1 px-4 py-2 rounded-xl border border-destructive/30 bg-destructive/10 hover:bg-destructive/20 text-destructive text-xs font-bold transition-all"
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </button>

                      <button
                        type="button"
                        onClick={() => handleApprovalAction(ws.id, "APPROVED")}
                        className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs shadow-md transition-all"
                      >
                        <Check className="h-4 w-4" />
                        Approve & Assign to Student
                      </button>
                    </div>
                  </div>

                  {/* Preview Switcher Tabs */}
                  <div className="flex items-center gap-2 border-b border-border/60 pb-2 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setActivePreviewTabMap((prev) => ({ ...prev, [ws.id]: "questions" }))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        previewTab === "questions" ? "bg-primary text-primary-foreground shadow-xs" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Questions & Structure ({totalQuestionsCount})
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePreviewTabMap((prev) => ({ ...prev, [ws.id]: "html" }))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        previewTab === "html" ? "bg-primary text-primary-foreground shadow-xs" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <FileCode className="h-3.5 w-3.5" />
                      HTML Overview
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePreviewTabMap((prev) => ({ ...prev, [ws.id]: "answerKey" }))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        previewTab === "answerKey" ? "bg-primary text-primary-foreground shadow-xs" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <Key className="h-3.5 w-3.5" />
                      Answer Key
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePreviewTabMap((prev) => ({ ...prev, [ws.id]: "rubric" }))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        previewTab === "rubric" ? "bg-primary text-primary-foreground shadow-xs" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Subjective Rubric
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePreviewTabMap((prev) => ({ ...prev, [ws.id]: "explanation" }))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        previewTab === "explanation" ? "bg-primary text-primary-foreground shadow-xs" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Explanations
                    </button>
                  </div>

                  {/* Preview Tab Content */}
                  <div className="p-4 rounded-xl border border-border bg-secondary/15 min-h-[140px]">
                    {previewTab === "questions" && (
                      <div className="space-y-4">
                        {sections.length === 0 ? (
                          <div className="text-xs text-muted-foreground italic font-medium p-3">No structured questions found.</div>
                        ) : (
                          sections.map((sec: Record<string, unknown>, secIdx: number) => {
                            const secQuestions = (sec.questions as Array<Record<string, unknown>>) || [];
                            return (
                              <div key={(sec.id as string) || secIdx} className="p-4 rounded-xl border border-border bg-card space-y-3">
                                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-extrabold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                                      {(sec.subject as string) || "General"}
                                    </span>
                                    <h4 className="text-sm font-extrabold font-title">{sec.title as string}</h4>
                                  </div>
                                  <span className="text-[10px] font-bold text-muted-foreground">
                                    {secQuestions.length} Questions
                                  </span>
                                </div>

                                {Boolean(sec.instructions) && (
                                  <p className="text-xs font-semibold text-muted-foreground italic bg-secondary/50 p-2.5 rounded-lg border border-border/40">
                                    Instructions: {sec.instructions as string}
                                  </p>
                                )}

                                {Boolean(sec.passage) && (
                                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs italic space-y-1">
                                    <span className="font-extrabold text-primary not-italic block uppercase text-[10px]">Reading Passage:</span>
                                    <p>&quot;{sec.passage as string}&quot;</p>
                                  </div>
                                )}

                                <div className="space-y-3 pt-1">
                                  {secQuestions.map((q: Record<string, unknown>) => {
                                    globalQCounter += 1;
                                    const options = Array.isArray(q.options) ? (q.options as string[]) : [];
                                    const pairs = Array.isArray(q.pairs) ? (q.pairs as Array<Record<string, unknown>>) : [];
                                    return (
                                      <div key={q.id as string} className="p-3.5 rounded-xl border border-border/80 bg-secondary/20 space-y-2 text-xs">
                                        <div className="flex items-start justify-between gap-2">
                                          <span className="font-bold text-foreground">
                                            <span className="text-primary mr-1.5 font-extrabold">Q{globalQCounter}.</span>
                                            {q.text as string}
                                          </span>
                                          <span className="shrink-0 text-[10px] font-extrabold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                                            {(q.points as number) || 10} pts ({q.type as string})
                                          </span>
                                        </div>

                                        {q.type === "MULTIPLE_CHOICE" && options.length > 0 && (
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 pl-2">
                                            {options.map((opt: string, optIdx: number) => (
                                              <div key={optIdx} className="p-1.5 rounded border border-border bg-card text-[11px] font-medium text-foreground">
                                                <span className="font-bold text-primary mr-1">{String.fromCharCode(65 + optIdx)}.</span> {opt}
                                              </div>
                                            ))}
                                          </div>
                                        )}

                                        {q.type === "FILL_IN_BLANK" && Boolean(q.template) && (
                                          <div className="p-2 rounded bg-card border border-border text-[11px] font-mono text-foreground font-semibold">
                                            Template: {(q.template as string).replace(/\[blank\d*\]/g, "[ _____ ]")}
                                          </div>
                                        )}

                                        {q.type === "MATCHING" && pairs.length > 0 && (
                                          <div className="space-y-1 pt-1 pl-2">
                                            {pairs.map((p: Record<string, unknown>, pIdx: number) => (
                                              <div key={pIdx} className="flex items-center justify-between p-1.5 rounded bg-card border border-border text-[11px] font-medium">
                                                <span className="font-bold text-foreground">{p.left as string}</span>
                                                <span className="text-muted-foreground font-bold">➔</span>
                                                <span className="text-primary font-bold">{p.right as string}</span>
                                              </div>
                                            ))}
                                          </div>
                                        )}

                                        {q.type === "ORDERING" && Array.isArray(q.items) && (
                                          <div className="flex flex-wrap gap-1.5 pt-1 pl-2">
                                            {(q.items as string[]).map((it: string, itIdx: number) => (
                                              <span key={itIdx} className="px-2 py-1 rounded bg-card border border-border text-[11px] font-bold">
                                                {itIdx + 1}. {it}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    {previewTab === "html" && (
                      <div className="space-y-3">
                        <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Rendered HTML Overview:</div>
                        <div
                          className="prose dark:prose-invert max-w-none text-sm font-medium"
                          dangerouslySetInnerHTML={{ __html: sanitizePreviewHtml(ws.htmlContent) }}
                        />
                      </div>
                    )}

                    {previewTab === "answerKey" && (
                      <div className="space-y-2 text-xs font-mono">
                        <div className="text-xs font-bold font-sans text-muted-foreground uppercase tracking-wider mb-2">Answer Key Mapping:</div>
                        <pre className="p-3 rounded-lg bg-black/20 text-emerald-400 overflow-x-auto">
                          {JSON.stringify(answerKeyObj, null, 2)}
                        </pre>
                      </div>
                    )}

                    {previewTab === "rubric" && (
                      <div className="space-y-2 text-xs font-mono">
                        <div className="text-xs font-bold font-sans text-muted-foreground uppercase tracking-wider mb-2">Subjective Rubric Criteria:</div>
                        <pre className="p-3 rounded-lg bg-black/20 text-purple-300 overflow-x-auto">
                          {JSON.stringify(rubricObj, null, 2)}
                        </pre>
                      </div>
                    )}

                    {previewTab === "explanation" && (
                      <div className="space-y-2 text-xs font-mono">
                        <div className="text-xs font-bold font-sans text-muted-foreground uppercase tracking-wider mb-2">Step-by-Step Solutions:</div>
                        <pre className="p-3 rounded-lg bg-black/20 text-amber-300 overflow-x-auto">
                          {JSON.stringify(explanationObj, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
