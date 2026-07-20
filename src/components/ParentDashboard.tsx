"use client";

import React, { useState, useEffect } from "react";
import { 
  BarChart3, 
  BookOpen, 
  Settings as SettingsIcon, 
  Lock, 
  Plus, 
  Trash2, 
  Check, 
  AlertCircle, 
  Clock, 
  Award, 
  ListPlus, 
  Brain,
  Sparkles
} from "lucide-react";
import { LearningEngineCard, DomainAnalyticItem } from "@/components/learning/LearningEngineCard";
import { ParentAIApproval } from "@/components/parent/ParentAIApproval";

interface StudentStats {
  id: string;
  name: string;
  grade: string;
  totalXP: number;
  badgesCount: number;
}

interface WorksheetItem {
  id: string;
  title: string;
  description: string;
  gradeLevel: string;
  subject: string;
  questionsCount: number;
  attemptsCount: number;
}

interface AttemptItem {
  id: string;
  studentName: string;
  worksheetTitle: string;
  score: number;
  totalQuestions: number;
  completedAt: string;
}

interface SettingsConfig {
  parentPin: string;
  systemName: string;
  systemTheme: string;
  volumeEnabled: boolean;
  localNetworkAccess: boolean;
}

interface ParentDashboardProps {
  initialSettings: SettingsConfig;
  students: StudentStats[];
  initialWorksheets: WorksheetItem[];
  recentAttempts: AttemptItem[];
}

export function ParentDashboard({
  initialSettings,
  students,
  initialWorksheets,
  recentAttempts,
}: ParentDashboardProps) {
  const [isVerified, setIsVerified] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"analytics" | "learning" | "ai-approval" | "worksheets" | "settings">("analytics");
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || "");
  const [studentAnalyticsMap, setStudentAnalyticsMap] = useState<Record<string, DomainAnalyticItem[]>>({});

  const [settings, setSettings] = useState<SettingsConfig>(initialSettings);
  const [worksheets, setWorksheets] = useState<WorksheetItem[]>(initialWorksheets);

  // Form states for creating worksheet
  const [wsTitle, setWsTitle] = useState("");
  const [wsDesc, setWsDesc] = useState("");
  const [wsGrade, setWsGrade] = useState("2nd Class");
  const [wsSubject, setWsSubject] = useState("Math");
  const [newQuestions, setNewQuestions] = useState<
    { text: string; type: string; options: string[]; correctAnswer: string; points: number }[]
  >([{ text: "", type: "MULTIPLE_CHOICE", options: ["", "", "", ""], correctAnswer: "", points: 10 }]);

  const [wsStatusMsg, setWsStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [settingsMsg, setSettingsMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Fetch domain analytics for selected student
  useEffect(() => {
    if (activeTab === "learning" && selectedStudentId && !studentAnalyticsMap[selectedStudentId]) {
      fetch(`/api/students/${selectedStudentId}/analytics`)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setStudentAnalyticsMap((prev) => ({
              ...prev,
              [selectedStudentId]: data,
            }));
          }
        })
        .catch(console.error);
    }
  }, [activeTab, selectedStudentId, studentAnalyticsMap]);

  // PIN Verification
  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);

    try {
      const res = await fetch("/api/parent/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await res.json();
      if (data.isValid) {
        setIsVerified(true);
      } else {
        setPinError("Incorrect PIN. Please try again.");
        setPinInput("");
      }
    } catch (err) {
      console.error("PIN verification error:", err);
      setPinError("Verification error. Try again.");
    }
  };

  const handleKeypadClick = (num: string) => {
    setPinError(null);
    if (pinInput.length < 4) {
      setPinInput((prev) => prev + num);
    }
  };

  const handleKeypadClear = () => {
    setPinInput("");
  };

  const handleAddQuestionRow = () => {
    setNewQuestions((prev) => [
      ...prev,
      { text: "", type: "MULTIPLE_CHOICE", options: ["", "", "", ""], correctAnswer: "", points: 10 },
    ]);
  };

  const handleRemoveQuestionRow = (idx: number) => {
    setNewQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleQuestionChange = (idx: number, field: string, value: unknown) => {
    setNewQuestions((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };
      return copy;
    });
  };

  const handleOptionChange = (qIdx: number, optIdx: number, val: string) => {
    setNewQuestions((prev) => {
      const copy = [...prev];
      const opts = [...copy[qIdx].options];
      opts[optIdx] = val;
      copy[qIdx].options = opts;
      return copy;
    });
  };

  const handleCreateWorksheetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWsStatusMsg(null);

    if (!wsTitle.trim()) {
      setWsStatusMsg({ type: "error", text: "Worksheet title is required" });
      return;
    }

    try {
      const res = await fetch("/api/parent/worksheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: wsTitle,
          description: wsDesc,
          gradeLevel: wsGrade,
          subject: wsSubject,
          questions: newQuestions,
        }),
      });

      if (!res.ok) throw new Error("Failed to create worksheet");

      const created = await res.json();
      setWorksheets((prev) => [created, ...prev]);
      setWsStatusMsg({ type: "success", text: `Worksheet "${created.title}" created successfully!` });

      // Reset form
      setWsTitle("");
      setWsDesc("");
      setNewQuestions([{ text: "", type: "MULTIPLE_CHOICE", options: ["", "", "", ""], correctAnswer: "", points: 10 }]);
    } catch (err) {
      console.error("Create worksheet error:", err);
      setWsStatusMsg({ type: "error", text: "Error creating worksheet" });
    }
  };

  const handleDeleteWorksheet = async (id: string) => {
    if (!confirm("Are you sure you want to delete this worksheet?")) return;

    try {
      const res = await fetch(`/api/parent/worksheets/${id}`, { method: "DELETE" });
      if (res.ok) {
        setWorksheets((prev) => prev.filter((w) => w.id !== id));
      }
    } catch (err) {
      console.error("Delete worksheet error:", err);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsMsg(null);

    if (settings.parentPin.length !== 4 || isNaN(Number(settings.parentPin))) {
      setSettingsMsg({ type: "error", text: "PIN must be exactly 4 digits" });
      return;
    }

    try {
      const res = await fetch("/api/parent/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      if (res.ok) {
        setSettingsMsg({ type: "success", text: "Settings saved successfully!" });
      } else {
        setSettingsMsg({ type: "error", text: "Failed to update settings" });
      }
    } catch (err) {
      console.error("Save settings error:", err);
      setSettingsMsg({ type: "error", text: "Connection error" });
    }
  };

  // PIN input pad modal
  if (!isVerified) {
    return (
      <div className="flex items-center justify-center py-10 sm:py-16 md:py-24 max-w-sm mx-auto animate-fade-in">
        <div className="w-full rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg text-center space-y-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive border border-destructive/20 shadow-sm">
            <Lock className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-title font-extrabold tracking-tight">Parent Dashboard Gate</h2>
            <p className="text-xs text-muted-foreground">Enter your 4-digit PIN to access supervisor settings.</p>
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-6">
            <div className="flex justify-center gap-4 py-2">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-4 w-4 rounded-full border transition-all ${
                    pinInput.length > idx ? "bg-primary border-primary scale-110" : "border-border bg-secondary"
                  }`}
                />
              ))}
            </div>

            {pinError && (
              <div className="flex items-center gap-1.5 justify-center text-xs font-bold text-destructive">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{pinError}</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 max-w-[240px] mx-auto">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleKeypadClick(num)}
                  className="h-12 w-12 rounded-xl bg-secondary/80 hover:bg-secondary border border-border text-sm font-black active:scale-95 transition-all"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={handleKeypadClear}
                className="h-12 w-12 rounded-xl bg-secondary/40 text-muted-foreground hover:text-foreground text-xs font-bold active:scale-95 transition-all"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleKeypadClick("0")}
                className="h-12 w-12 rounded-xl bg-secondary/80 hover:bg-secondary border border-border text-sm font-black active:scale-95 transition-all"
              >
                0
              </button>
              <button
                type="submit"
                disabled={pinInput.length !== 4}
                className="h-12 w-12 rounded-xl bg-primary disabled:opacity-40 text-primary-foreground text-xs font-black active:scale-95 transition-all flex items-center justify-center"
              >
                <Check className="h-5 w-5" />
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const activeStudent = students.find((s) => s.id === selectedStudentId) || students[0];

  return (
    <div className="space-y-8 pb-12 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-6">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-destructive bg-destructive/10 px-2 py-0.5 rounded border border-destructive/20">
            Supervisor Mode
          </span>
          <h1 className="text-3xl font-title font-extrabold tracking-tight mt-1">Parent Dashboard</h1>
        </div>

        {/* Tab switchers */}
        <div className="flex rounded-lg bg-secondary/80 p-1 border border-border/60 overflow-x-auto">
          <button
            onClick={() => setActiveTab("analytics")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all shrink-0 ${
              activeTab === "analytics" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Analytics
          </button>

          <button
            onClick={() => setActiveTab("learning")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all shrink-0 ${
              activeTab === "learning" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Brain className="h-3.5 w-3.5 text-primary" />
            Learning Engine
          </button>

          <button
            onClick={() => setActiveTab("ai-approval")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all shrink-0 ${
              activeTab === "ai-approval" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            AI Worksheets & Approvals
          </button>

          <button
            onClick={() => setActiveTab("worksheets")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all shrink-0 ${
              activeTab === "worksheets" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Worksheets
          </button>

          <button
            onClick={() => setActiveTab("settings")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all shrink-0 ${
              activeTab === "settings" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <SettingsIcon className="h-3.5 w-3.5" />
            Settings
          </button>
        </div>
      </div>

      {/* Tab: AI Worksheets & Approval Workflow */}
      {activeTab === "ai-approval" && (
        <ParentAIApproval students={students} />
      )}

      {/* Tab: Learning Engine Recommendations */}
      {activeTab === "learning" && (
        <div className="space-y-6">
          {/* Student Selector Switcher */}
          <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card shadow-sm">
            <span className="text-xs font-bold text-muted-foreground">Select Student:</span>
            <div className="flex gap-2">
              {students.map((student) => (
                <button
                  key={student.id}
                  onClick={() => setSelectedStudentId(student.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                    selectedStudentId === student.id
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {student.name} ({student.grade})
                </button>
              ))}
            </div>
          </div>

          {activeStudent && (
            <LearningEngineCard
              studentName={activeStudent.name}
              currentStreak={0}
              highestStreak={0}
              analytics={studentAnalyticsMap[activeStudent.id] || []}
            />
          )}
        </div>
      )}

      {/* Tab: Analytics */}
      {activeTab === "analytics" && (
        <div className="space-y-8">
          {/* Kids stats summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {students.map((student) => {
              const level = Math.floor(student.totalXP / 100) + 1;
              return (
                <div key={student.id} className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-border/65 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-title text-lg font-black">
                        {student.name[0]}
                      </div>
                      <div className="text-left">
                        <h3 className="font-title font-bold text-base leading-none">{student.name}</h3>
                        <span className="text-[10px] text-muted-foreground font-bold">{student.grade}</span>
                      </div>
                    </div>
                    <span className="flex items-center gap-1 text-xs font-extrabold text-amber-500">
                      <Award className="h-4 w-4 fill-amber-500/20" />
                      {student.badgesCount} Badges
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 bg-secondary/30 rounded-lg">
                      <span className="text-[10px] text-muted-foreground font-bold uppercase block mb-0.5">Current Level</span>
                      <span className="text-lg font-black text-primary">Level {level}</span>
                    </div>
                    <div className="p-3 bg-secondary/30 rounded-lg">
                      <span className="text-[10px] text-muted-foreground font-bold uppercase block mb-0.5">Accumulated XP</span>
                      <span className="text-lg font-black text-foreground">{student.totalXP} XP</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recent activity attempts log */}
          <section className="space-y-4">
            <h2 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2">
              <Clock className="h-5 w-5 text-muted-foreground" />
              Live Classroom Activity Log
            </h2>

            {recentAttempts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground font-medium">
                No classroom logs recorded yet. Once kids complete their worksheets, attempts will display here.
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-bold">
                    <thead className="bg-secondary/40 border-b border-border text-[10px] text-muted-foreground uppercase tracking-wider">
                      <tr>
                        <th className="p-4">Student</th>
                        <th className="p-4">Worksheet</th>
                        <th className="p-4">Score</th>
                        <th className="p-4">Accuracy</th>
                        <th className="p-4">Date Completed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {recentAttempts.map((attempt) => {
                        const accuracy = Math.round((attempt.score / attempt.totalQuestions) * 100);
                        const date = new Date(attempt.completedAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        });
                        return (
                          <tr key={attempt.id} className="hover:bg-muted/20 transition-all">
                            <td className="p-4 font-extrabold text-foreground">{attempt.studentName}</td>
                            <td className="p-4 text-muted-foreground">{attempt.worksheetTitle}</td>
                            <td className="p-4">{attempt.score} / {attempt.totalQuestions}</td>
                            <td className="p-4 text-emerald-500 font-extrabold">{accuracy}%</td>
                            <td className="p-4 text-muted-foreground font-normal">{date}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab: Worksheets */}
      {activeTab === "worksheets" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Worksheet creation form */}
          <div className="lg:col-span-1 space-y-4">
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
              <h2 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2 border-b border-border/70 pb-3">
                <ListPlus className="h-5 w-5 text-primary" />
                Create New Worksheet
              </h2>

              {wsStatusMsg && (
                <div className={`p-3 rounded-lg text-xs font-bold text-center ${
                  wsStatusMsg.type === "success" ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" : "bg-destructive/10 text-destructive border border-destructive/20"
                }`}>
                  {wsStatusMsg.text}
                </div>
              )}

              <form onSubmit={handleCreateWorksheetSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground block">Title</label>
                  <input
                    type="text"
                    required
                    value={wsTitle}
                    onChange={(e) => setWsTitle(e.target.value)}
                    placeholder="e.g. Multiplication Challenge"
                    className="w-full p-2.5 rounded-lg border border-border bg-background text-xs font-bold outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground block">Grade Level</label>
                    <select
                      value={wsGrade}
                      onChange={(e) => setWsGrade(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-border bg-background text-xs font-bold outline-none focus:border-primary"
                    >
                      <option value="2nd Class">2nd Class</option>
                      <option value="5th Class">5th Class</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground block">Subject</label>
                    <select
                      value={wsSubject}
                      onChange={(e) => setWsSubject(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-border bg-background text-xs font-bold outline-none focus:border-primary"
                    >
                      <option value="Math">Math</option>
                      <option value="English">English</option>
                      <option value="Science">Science</option>
                      <option value="Geography">Geography</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground block">Description</label>
                  <textarea
                    rows={2}
                    value={wsDesc}
                    onChange={(e) => setWsDesc(e.target.value)}
                    placeholder="Short description..."
                    className="w-full p-2.5 rounded-lg border border-border bg-background text-xs font-medium outline-none focus:border-primary resize-none"
                  />
                </div>

                {/* Question items builder */}
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-foreground">Questions ({newQuestions.length})</span>
                    <button
                      type="button"
                      onClick={handleAddQuestionRow}
                      className="flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Question
                    </button>
                  </div>

                  {newQuestions.map((q, idx) => (
                    <div key={idx} className="p-3 rounded-lg border border-border/80 bg-secondary/20 space-y-3 relative text-xs">
                      <div className="flex items-center justify-between font-bold text-[11px] text-muted-foreground">
                        <span>Question #{idx + 1}</span>
                        {newQuestions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestionRow(idx)}
                            className="text-destructive hover:underline text-[10px]"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        required
                        value={q.text}
                        onChange={(e) => handleQuestionChange(idx, "text", e.target.value)}
                        placeholder="Question prompt..."
                        className="w-full p-2 rounded border border-border bg-background outline-none font-bold"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={q.type}
                          onChange={(e) => handleQuestionChange(idx, "type", e.target.value)}
                          className="p-1.5 rounded border border-border bg-background outline-none font-bold text-[11px]"
                        >
                          <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                          <option value="INPUT">Fill in Answer</option>
                        </select>
                        <input
                          type="text"
                          required
                          value={q.correctAnswer}
                          onChange={(e) => handleQuestionChange(idx, "correctAnswer", e.target.value)}
                          placeholder="Correct Answer"
                          className="p-1.5 rounded border border-border bg-background outline-none font-bold text-[11px]"
                        />
                      </div>

                      {q.type === "MULTIPLE_CHOICE" && (
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          {q.options.map((opt, optIdx) => (
                            <input
                              key={optIdx}
                              type="text"
                              required
                              value={opt}
                              onChange={(e) => handleOptionChange(idx, optIdx, e.target.value)}
                              placeholder={`Option ${optIdx + 1}`}
                              className="p-1.5 rounded border border-border/70 bg-background text-[11px] outline-none"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground py-2.5 text-xs font-extrabold shadow-sm transition-all"
                >
                  <Plus className="h-4 w-4" />
                  Save & Publish Worksheet
                </button>
              </form>
            </div>
          </div>

          {/* Published Worksheets List */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-title font-extrabold tracking-tight flex items-center justify-between">
              <span>All Active Worksheets ({worksheets.length})</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {worksheets.map((ws) => (
                <div key={ws.id} className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3 relative group">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                      {ws.gradeLevel} • {ws.subject}
                    </span>
                    <button
                      onClick={() => handleDeleteWorksheet(ws.id)}
                      className="text-muted-foreground hover:text-destructive p-1 transition-colors"
                      title="Delete Worksheet"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <h3 className="font-title font-bold text-sm leading-snug">{ws.title}</h3>
                    <p className="text-xs text-muted-foreground line-clamp-2">{ws.description || "Standard worksheet quest."}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border/50 text-[10px] font-bold text-muted-foreground">
                    <span>{ws.questionsCount} Questions</span>
                    <span>{ws.attemptsCount} Attempts Completed</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Settings */}
      {activeTab === "settings" && (
        <div className="max-w-xl mx-auto rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
          <div className="space-y-1">
            <h2 className="text-lg font-title font-extrabold tracking-tight">System Preferences & Security</h2>
            <p className="text-xs text-muted-foreground">Manage your parent PIN and application configuration.</p>
          </div>

          {settingsMsg && (
            <div className={`p-3 rounded-lg text-xs font-bold text-center ${
              settingsMsg.type === "success" ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {settingsMsg.text}
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs font-bold">
            <div className="space-y-1">
              <label className="text-muted-foreground block">System Name</label>
              <input
                type="text"
                value={settings.systemName}
                onChange={(e) => setSettings({ ...settings, systemName: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-border bg-background outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="text-muted-foreground block">Parent PIN (4 Digits)</label>
              <input
                type="password"
                maxLength={4}
                value={settings.parentPin}
                onChange={(e) => setSettings({ ...settings, parentPin: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-border bg-background outline-none focus:border-primary tracking-widest font-mono text-center text-sm"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-foreground">Enable Sound Effects Synthesizer</span>
              <input
                type="checkbox"
                checked={settings.volumeEnabled}
                onChange={(e) => setSettings({ ...settings, volumeEnabled: e.target.checked })}
                className="h-4 w-4 rounded accent-primary cursor-pointer"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground font-black shadow-sm transition-all mt-4"
            >
              Save System Settings
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
