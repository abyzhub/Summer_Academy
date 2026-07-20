"use client";

import React, { useState } from "react";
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
  HelpCircle
} from "lucide-react";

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

  const [activeTab, setActiveTab] = useState<"analytics" | "worksheets" | "settings">("analytics");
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

  // Delete Worksheet
  const handleDeleteWorksheet = async (id: string) => {
    if (!confirm("Are you sure you want to delete this worksheet? All student attempts will also be deleted.")) {
      return;
    }

    try {
      const res = await fetch(`/api/parent/worksheets/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setWorksheets((prev) => prev.filter((w) => w.id !== id));
      } else {
        alert("Failed to delete worksheet");
      }
    } catch (err) {
      console.error("Delete worksheet error:", err);
      alert("Error deleting worksheet");
    }
  };

  // Add Question to Form
  const addQuestionField = () => {
    setNewQuestions((prev) => [
      ...prev,
      { text: "", type: "MULTIPLE_CHOICE", options: ["", "", "", ""], correctAnswer: "", points: 10 },
    ]);
  };

  // Remove Question from Form
  const removeQuestionField = (index: number) => {
    if (newQuestions.length === 1) return;
    setNewQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const updateQuestionData = (index: number, key: string, value: string | number | string[]) => {
    setNewQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, [key]: value } : q))
    );
  };

  const updateOptionData = (qIndex: number, optIndex: number, value: string) => {
    setNewQuestions((prev) =>
      prev.map((q, i) => {
        if (i === qIndex) {
          const opts = [...q.options];
          opts[optIndex] = value;
          return { ...q, options: opts };
        }
        return q;
      })
    );
  };

  // Create Worksheet Form Submission
  const handleCreateWorksheet = async (e: React.FormEvent) => {
    e.preventDefault();
    setWsStatusMsg(null);

    // Validation
    if (!wsTitle.trim()) {
      setWsStatusMsg({ type: "error", text: "Worksheet Title is required" });
      return;
    }

    for (let i = 0; i < newQuestions.length; i++) {
      const q = newQuestions[i];
      if (!q.text.trim()) {
        setWsStatusMsg({ type: "error", text: `Question ${i + 1} text is empty` });
        return;
      }
      if (!q.correctAnswer.trim()) {
        setWsStatusMsg({ type: "error", text: `Question ${i + 1} is missing a correct answer` });
        return;
      }
      if (q.type === "MULTIPLE_CHOICE") {
        if (q.options.some((o) => !o.trim())) {
          setWsStatusMsg({ type: "error", text: `Question ${i + 1} must have all 4 options filled out` });
          return;
        }
      }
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

      if (res.ok) {
        const data = await res.json();
        setWorksheets((prev) => [
          {
            id: data.id,
            title: data.title,
            description: data.description || "",
            gradeLevel: data.gradeLevel,
            subject: data.subject,
            questionsCount: data.questions.length,
            attemptsCount: 0,
          },
          ...prev,
        ]);
        setWsStatusMsg({ type: "success", text: "Worksheet created successfully!" });
        // Reset form
        setWsTitle("");
        setWsDesc("");
        setNewQuestions([{ text: "", type: "MULTIPLE_CHOICE", options: ["", "", "", ""], correctAnswer: "", points: 10 }]);
      } else {
        const err = await res.json();
        setWsStatusMsg({ type: "error", text: err.error || "Failed to create worksheet" });
      }
    } catch (err) {
      console.error("Create worksheet error:", err);
      setWsStatusMsg({ type: "error", text: "Connection error" });
    }
  };

  // Settings Save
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
            {/* Dots representation of pin */}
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

            {/* Keypad */}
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
                className="h-12 w-12 rounded-xl bg-secondary/50 hover:bg-secondary/80 border border-border text-xs font-bold active:scale-95 transition-all text-muted-foreground"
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
        <div className="flex rounded-lg bg-secondary/80 p-1 border border-border/60">
          <button
            onClick={() => setActiveTab("analytics")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all ${
              activeTab === "analytics" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Analytics
          </button>
          <button
            onClick={() => setActiveTab("worksheets")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all ${
              activeTab === "worksheets" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Worksheets
          </button>
          <button
            onClick={() => setActiveTab("settings")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all ${
              activeTab === "settings" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <SettingsIcon className="h-3.5 w-3.5" />
            Settings
          </button>
        </div>
      </div>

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
                          <tr key={attempt.id} className="hover:bg-muted/10">
                            <td className="p-4 font-extrabold text-foreground">{attempt.studentName}</td>
                            <td className="p-4 text-muted-foreground">{attempt.worksheetTitle}</td>
                            <td className="p-4 text-foreground">{attempt.score} / {attempt.totalQuestions}</td>
                            <td className="p-4">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                                accuracy === 100 
                                  ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                  : accuracy >= 70
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                    : "bg-destructive/10 text-destructive border-destructive/20"
                              }`}>
                                {accuracy}%
                              </span>
                            </td>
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

      {/* Tab: Manage Worksheets */}
      {activeTab === "worksheets" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Create worksheet Form */}
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-6">
              <h2 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2 border-b border-border/80 pb-3">
                <ListPlus className="h-5 w-5 text-primary" />
                Create New Worksheet
              </h2>

              {wsStatusMsg && (
                <div className={`p-4 rounded-xl text-xs font-bold border flex items-center gap-2 ${
                  wsStatusMsg.type === "success" 
                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                    : "bg-destructive/10 text-destructive border-destructive/20"
                }`}>
                  <AlertCircle className="h-4.5 w-4.5 shrink-0" />
                  <span>{wsStatusMsg.text}</span>
                </div>
              )}

              <form onSubmit={handleCreateWorksheet} className="space-y-6 text-xs font-bold">
                {/* Basic info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-muted-foreground">Worksheet Title</label>
                    <input
                      type="text"
                      value={wsTitle}
                      onChange={(e) => setWsTitle(e.target.value)}
                      placeholder="e.g. Addition Quest 3"
                      className="w-full p-3 rounded-lg border border-border bg-background outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-muted-foreground">Subject</label>
                    <select
                      value={wsSubject}
                      onChange={(e) => setWsSubject(e.target.value)}
                      className="w-full p-3 rounded-lg border border-border bg-background outline-none focus:border-primary"
                    >
                      <option value="Math">Math</option>
                      <option value="English">English</option>
                      <option value="Science">Science</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-muted-foreground">Grade Target</label>
                    <select
                      value={wsGrade}
                      onChange={(e) => setWsGrade(e.target.value)}
                      className="w-full p-3 rounded-lg border border-border bg-background outline-none focus:border-primary"
                    >
                      <option value="2nd Class">2nd Class (Son)</option>
                      <option value="5th Class">5th Class (Daughter)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-muted-foreground">Short Description</label>
                    <input
                      type="text"
                      value={wsDesc}
                      onChange={(e) => setWsDesc(e.target.value)}
                      placeholder="e.g. Practice adding double digits"
                      className="w-full p-3 rounded-lg border border-border bg-background outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Questions editor */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-t border-border/60 pt-4">
                    <span className="font-title font-extrabold text-sm text-foreground flex items-center gap-1.5">
                      <HelpCircle className="h-4 w-4 text-primary" />
                      Questions ({newQuestions.length})
                    </span>
                    <button
                      type="button"
                      onClick={addQuestionField}
                      className="flex items-center gap-1 py-1.5 px-3 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-all font-extrabold"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Question
                    </button>
                  </div>

                  <div className="space-y-6">
                    {newQuestions.map((q, qIdx) => (
                      <div key={qIdx} className="p-4 rounded-xl border border-border bg-secondary/20 relative space-y-4">
                        {/* Remove question button */}
                        {newQuestions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeQuestionField(qIdx)}
                            className="absolute top-3 right-3 text-muted-foreground hover:text-destructive"
                            title="Remove Question"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}

                        <div className="space-y-1">
                          <span className="text-[10px] text-muted-foreground uppercase font-black">Question {qIdx + 1}</span>
                          <input
                            type="text"
                            value={q.text}
                            onChange={(e) => updateQuestionData(qIdx, "text", e.target.value)}
                            placeholder="e.g. What is 5 + 6?"
                            className="w-full p-2.5 rounded-lg border border-border bg-background outline-none focus:border-primary text-xs"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-muted-foreground">Type</label>
                            <select
                              value={q.type}
                              onChange={(e) => updateQuestionData(qIdx, "type", e.target.value)}
                              className="w-full p-2 rounded-lg border border-border bg-background outline-none text-xs"
                            >
                              <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                              <option value="INPUT">Free Text Input</option>
                            </select>
                          </div>
                          <div className="space-y-1.5 sm:col-span-2">
                            <label className="text-[10px] text-muted-foreground">Correct Answer</label>
                            <input
                              type="text"
                              value={q.correctAnswer}
                              onChange={(e) => updateQuestionData(qIdx, "correctAnswer", e.target.value)}
                              placeholder="Must match options or spelling exactly"
                              className="w-full p-2 rounded-lg border border-border bg-background outline-none focus:border-primary text-xs"
                            />
                          </div>
                        </div>

                        {/* If Multiple Choice, show options */}
                        {q.type === "MULTIPLE_CHOICE" && (
                          <div className="grid grid-cols-2 gap-3 pt-2">
                            {q.options.map((opt, optIdx) => (
                              <div key={optIdx} className="space-y-1">
                                <label className="text-[9px] text-muted-foreground">Option {optIdx + 1}</label>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) => updateOptionData(qIdx, optIdx, e.target.value)}
                                  placeholder={`Choice ${optIdx + 1}`}
                                  className="w-full p-2 rounded-lg border border-border bg-background outline-none focus:border-primary text-xs"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground font-black shadow-md transition-all flex items-center justify-center gap-1.5"
                >
                  <Check className="h-4.5 w-4.5" />
                  Save Worksheet
                </button>
              </form>
            </div>
          </div>

          {/* Right: Worksheets list */}
          <div className="space-y-6">
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
              <h2 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2 border-b border-border/80 pb-3">
                <BookOpen className="h-5 w-5 text-muted-foreground" />
                Seeded Worksheets
              </h2>

              <div className="space-y-3">
                {worksheets.map((ws) => (
                  <div key={ws.id} className="p-3.5 rounded-lg border border-border bg-secondary/20 flex justify-between items-start gap-4">
                    <div className="text-left space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[9px] font-black text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20">
                          {ws.subject}
                        </span>
                        <span className="text-[9px] font-black text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                          {ws.gradeLevel}
                        </span>
                      </div>
                      <h4 className="text-xs font-extrabold text-foreground leading-snug">{ws.title}</h4>
                      <p className="text-[10px] text-muted-foreground font-normal leading-snug">
                        {ws.questionsCount} questions • {ws.attemptsCount} attempts completed
                      </p>
                    </div>

                    <button
                      onClick={() => handleDeleteWorksheet(ws.id)}
                      className="text-muted-foreground hover:text-destructive shrink-0 mt-0.5"
                      title="Delete Worksheet"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Settings */}
      {activeTab === "settings" && (
        <div className="max-w-xl">
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-6">
            <h2 className="text-lg font-title font-extrabold tracking-tight flex items-center gap-2 border-b border-border/80 pb-3">
              <SettingsIcon className="h-5 w-5 text-primary" />
              Configure System Options
            </h2>

            {settingsMsg && (
              <div className={`p-4 rounded-xl text-xs font-bold border flex items-center gap-2 ${
                settingsMsg.type === "success" 
                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                  : "bg-destructive/10 text-destructive border-destructive/20"
              }`}>
                <AlertCircle className="h-4.5 w-4.5 shrink-0" />
                <span>{settingsMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-6 text-xs font-bold">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-muted-foreground">Academy Name</label>
                  <input
                    type="text"
                    value={settings.systemName}
                    onChange={(e) => setSettings({ ...settings, systemName: e.target.value })}
                    className="w-full p-3 rounded-lg border border-border bg-background outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-muted-foreground">Parent Supervisor PIN</label>
                  <input
                    type="text"
                    maxLength={4}
                    value={settings.parentPin}
                    onChange={(e) => setSettings({ ...settings, parentPin: e.target.value.replace(/\D/g, "") })}
                    placeholder="Enter 4 digits"
                    className="w-full p-3 rounded-lg border border-border bg-background outline-none focus:border-primary tracking-widest text-center text-sm"
                  />
                  <p className="text-[10px] text-muted-foreground font-normal">Use this PIN to access the parent dashboard on all device interfaces.</p>
                </div>

                <div className="border-t border-border/60 my-4 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-left space-y-0.5">
                      <span className="text-foreground font-extrabold block">Volume & Audio Synthesis</span>
                      <span className="text-[10px] text-muted-foreground font-normal">Enable micro sounds and celebrations inside worksheets.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.volumeEnabled}
                      onChange={(e) => setSettings({ ...settings, volumeEnabled: e.target.checked })}
                      className="h-5 w-5 accent-primary cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-border/40 pt-3">
                    <div className="text-left space-y-0.5">
                      <span className="text-foreground font-extrabold block">Local Network Broadcast</span>
                      <span className="text-[10px] text-muted-foreground font-normal">Configure the system to bind to local addresses for tablets/iPads.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.localNetworkAccess}
                      onChange={(e) => setSettings({ ...settings, localNetworkAccess: e.target.checked })}
                      className="h-5 w-5 accent-primary cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground font-black shadow-md transition-all flex items-center justify-center gap-1.5"
              >
                <Check className="h-4.5 w-4.5" />
                Save Settings Configuration
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
