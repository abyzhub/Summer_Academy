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
  ListPlus, 
  Brain,
  Sparkles,
  Search,
  Printer,
  Trophy,
  Target,
  TrendingUp,
  Sun,
  Moon,
  Palette
} from "lucide-react";
import { LearningEngineCard, DomainAnalyticItem } from "@/components/learning/LearningEngineCard";
import { ParentAIApproval } from "@/components/parent/ParentAIApproval";
import { SkillRadarChart } from "@/components/parent/SkillRadarChart";
import { ActivityHeatmap } from "@/components/parent/ActivityHeatmap";
import { ExportReportModal } from "@/components/parent/ExportReportModal";
import { useTheme } from "@/components/ThemeProvider";

interface StudentStats {
  id: string;
  name: string;
  grade: string;
  totalXP: number;
  currentStreak: number;
  highestStreak: number;
  badgesCount: number;
  analytics?: DomainAnalyticItem[];
  skills?: Array<{ name: string; proficiency: number }>;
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

  const [activeTab, setActiveTab] = useState<"overview" | "learning" | "ai-approval" | "worksheets" | "analytics" | "settings">("overview");
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || "");
  const [studentAnalyticsMap, setStudentAnalyticsMap] = useState<Record<string, DomainAnalyticItem[]>>({});

  const [settings, setSettings] = useState<SettingsConfig>(initialSettings);
  const [worksheets, setWorksheets] = useState<WorksheetItem[]>(initialWorksheets);
  const [searchQuery, setSearchQuery] = useState("");

  // Theme Provider Hook
  const { isDark, themeColor, setDark, setThemeColor } = useTheme();

  // Export Modal state
  const [exportModal, setExportModal] = useState<{
    isOpen: boolean;
    mode: "report" | "worksheet";
    studentName?: string;
    studentGrade?: string;
    studentXP?: number;
    analytics?: DomainAnalyticItem[];
    worksheetTitle?: string;
    worksheetContent?: string;
  }>({ isOpen: false, mode: "report" });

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

  const [studentList, setStudentList] = useState<StudentStats[]>(students);
  const [kidMsg, setKidMsg] = useState<{ id?: string; type: "success" | "error"; text: string } | null>(null);
  const [isSavingKid, setIsSavingKid] = useState<Record<string, boolean>>({});
  const [isCreatingKid, setIsCreatingKid] = useState(false);
  const [newKidName, setNewKidName] = useState("");
  const [newKidGrade, setNewKidGrade] = useState("2nd Class");

  useEffect(() => {
    setStudentList(students);
  }, [students]);

  const handleStudentChange = (id: string, field: "name" | "grade", val: string) => {
    setStudentList((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: val } : s))
    );
  };

  const handleSaveKid = async (id: string) => {
    const kid = studentList.find((s) => s.id === id);
    if (!kid) return;

    setIsSavingKid((prev) => ({ ...prev, [id]: true }));
    setKidMsg(null);

    try {
      const res = await fetch(`/api/students/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: kid.name, grade: kid.grade }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update profile");
      }

      setKidMsg({ id, type: "success", text: `${kid.name}'s nickname & age group updated successfully!` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save kid info";
      setKidMsg({ id, type: "error", text: msg });
    } finally {
      setIsSavingKid((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleCreateKid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKidName.trim()) return;

    setIsCreatingKid(true);
    setKidMsg(null);

    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKidName.trim(), grade: newKidGrade }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create kid profile");
      }

      const newStudent: StudentStats = {
        id: data.id,
        name: data.name,
        grade: data.grade,
        totalXP: data.totalXP || 0,
        currentStreak: data.currentStreak || 0,
        highestStreak: data.highestStreak || 0,
        badgesCount: (data.badges || []).length,
      };

      setStudentList((prev) => [...prev, newStudent]);
      setNewKidName("");
      setKidMsg({ type: "success", text: `${newStudent.name}'s profile created successfully!` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create kid";
      setKidMsg({ type: "error", text: msg });
    } finally {
      setIsCreatingKid(false);
    }
  };

  // Populate initial analytics map from server props
  useEffect(() => {
    const initialMap: Record<string, DomainAnalyticItem[]> = {};
    students.forEach((s) => {
      if (s.analytics) initialMap[s.id] = s.analytics;
    });
    setStudentAnalyticsMap(initialMap);
  }, [students]);

  // Fetch domain analytics for selected student if missing
  useEffect(() => {
    if (selectedStudentId && !studentAnalyticsMap[selectedStudentId]) {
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
  }, [selectedStudentId, studentAnalyticsMap]);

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

  const handleUpdateDomainDifficulty = async (domain: string, difficulty: string) => {
    if (!selectedStudentId) return;

    try {
      const res = await fetch("/api/parent/analytics/difficulty", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: selectedStudentId, domain, difficulty }),
      });

      if (res.ok) {
        setStudentAnalyticsMap((prev) => {
          const currentList = prev[selectedStudentId] || [];
          const updatedList = currentList.map((item) => {
            if (item.domain === domain) {
              return {
                ...item,
                difficulty,
                recommendation:
                  difficulty === "Advanced" || difficulty === "Challenge"
                    ? ("Increase difficulty" as const)
                    : difficulty === "Beginner"
                    ? ("Focus & Support" as const)
                    : ("Keep same" as const),
                recReason: `Manual Parent Override set to ${difficulty}.`,
              };
            }
            return item;
          });
          return { ...prev, [selectedStudentId]: updatedList };
        });
      }
    } catch (err) {
      console.error("Failed to update difficulty:", err);
    }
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

  // Filtered lists based on search query
  const filteredAttempts = recentAttempts.filter(
    (a) =>
      a.worksheetTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.studentName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredWorksheets = worksheets.filter(
    (w) =>
      w.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.gradeLevel.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Active student stats & analytics
  const activeStudent = studentList.find((s) => s.id === selectedStudentId) || studentList[0];
  const activeAnalytics = studentAnalyticsMap[activeStudent?.id || ""] || activeStudent?.analytics || [];

  // Weak & Strong Areas calculation
  const strongAreas = activeAnalytics.filter((a) => a.averageAccuracy >= 80 && a.attemptsCount > 0);
  const weakAreas = activeAnalytics.filter((a) => a.averageAccuracy < 65 && a.attemptsCount > 0);

  // PIN Gate Screen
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

  // Sorted students for Leaderboard (by XP descending)
  const leaderboardStudents = [...studentList].sort((a, b) => b.totalXP - a.totalXP);

  return (
    <div className="space-y-8 pb-12 animate-fade-in">
      {/* Export Printable Report Modal */}
      <ExportReportModal
        isOpen={exportModal.isOpen}
        onClose={() => setExportModal({ ...exportModal, isOpen: false })}
        mode={exportModal.mode}
        studentName={exportModal.studentName || activeStudent?.name}
        studentGrade={exportModal.studentGrade || activeStudent?.grade}
        studentXP={exportModal.studentXP || activeStudent?.totalXP}
        analytics={exportModal.analytics || activeAnalytics}
        worksheetTitle={exportModal.worksheetTitle}
        worksheetContent={exportModal.worksheetContent}
      />

      {/* Page Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/80 pb-6">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-destructive bg-destructive/10 px-2 py-0.5 rounded border border-destructive/20">
            Supervisor Mode
          </span>
          <h1 className="text-3xl font-title font-extrabold tracking-tight mt-1">Parent Command Center</h1>
        </div>

        {/* Tab switchers */}
        <div className="flex rounded-xl bg-secondary/80 p-1 border border-border/60 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab("overview")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all shrink-0 ${
              activeTab === "overview" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Overview & Leaderboard
          </button>

          <button
            onClick={() => setActiveTab("learning")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all shrink-0 ${
              activeTab === "learning" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Brain className="h-3.5 w-3.5 text-primary" />
            Skill Radar & Adaptive
          </button>

          <button
            onClick={() => setActiveTab("ai-approval")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all shrink-0 ${
              activeTab === "ai-approval" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            AI Worksheets & Approvals
          </button>

          <button
            onClick={() => setActiveTab("analytics")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all shrink-0 ${
              activeTab === "analytics" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 text-emerald-500" />
            Heatmap & History
          </button>

          <button
            onClick={() => setActiveTab("worksheets")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all shrink-0 ${
              activeTab === "worksheets" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Worksheets & Print
          </button>

          <button
            onClick={() => setActiveTab("settings")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all shrink-0 ${
              activeTab === "settings" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <SettingsIcon className="h-3.5 w-3.5" />
            Settings & Themes
          </button>
        </div>
      </div>

      {/* Student Selector Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card shadow-sm">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-muted-foreground">Select Active Student:</span>
          <div className="flex gap-2">
            {studentList.map((student) => (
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

        <button
          type="button"
          onClick={() =>
            setExportModal({
              isOpen: true,
              mode: "report",
              studentName: activeStudent?.name,
              studentGrade: activeStudent?.grade,
              studentXP: activeStudent?.totalXP,
              analytics: activeAnalytics,
            })
          }
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold border border-border/80 transition-all self-start sm:self-auto"
        >
          <Printer className="h-3.5 w-3.5 text-primary" />
          Export Student Progress Report
        </button>
      </div>

      {/* Tab 1: Overview & Leaderboard */}
      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* Leaderboard Card Grid */}
          <section className="space-y-4">
            <h2 className="text-xl font-title font-extrabold tracking-tight flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              Academy Student Leaderboard
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {leaderboardStudents.map((student, rankIdx) => {
                const level = Math.floor(student.totalXP / 100) + 1;
                const medal = rankIdx === 0 ? "🥇" : rankIdx === 1 ? "🥈" : "🥉";

                return (
                  <div key={student.id} className="relative rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-border/60 pb-4">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{medal}</span>
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary font-title text-xl font-black">
                          {student.name[0]}
                        </div>
                        <div>
                          <h3 className="font-title font-bold text-lg leading-tight">{student.name}</h3>
                          <span className="text-xs text-muted-foreground font-bold">{student.grade}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-xl font-black text-primary block">{student.totalXP} XP</span>
                        <span className="text-xs text-muted-foreground font-bold">Level {level}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-center text-xs font-bold">
                      <div className="p-2.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-600 dark:text-orange-400">
                        <span className="text-[9px] uppercase block text-muted-foreground">Streak</span>
                        <span>{student.currentStreak} Days 🔥</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
                        <span className="text-[9px] uppercase block text-muted-foreground">Badges</span>
                        <span>{student.badgesCount} Unlocked 🏆</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/20 text-primary">
                        <span className="text-[9px] uppercase block text-muted-foreground">Highest Streak</span>
                        <span>{student.highestStreak} Days</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Skill Radar, Weak & Strong Areas */}
      {activeTab === "learning" && (
        <div className="space-y-8">
          {/* Radar Chart & Weak/Strong Split */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left: SVG Skill Radar Chart */}
            <div className="lg:col-span-1 rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <h3 className="text-lg font-title font-extrabold flex items-center gap-2 border-b border-border/80 pb-3">
                <Target className="h-5 w-5 text-primary" />
                Skill Radar Profile
              </h3>
              <SkillRadarChart
                skills={
                  activeStudent?.skills && activeStudent.skills.length > 0
                    ? activeStudent.skills
                    : activeAnalytics.map((a) => ({ name: a.domain, proficiency: a.averageAccuracy }))
                }
              />
            </div>

            {/* Right: Weak & Strong Areas & Today's Recommendation */}
            <div className="lg:col-span-2 space-y-6">
              {/* Today's Recommendation Banner */}
              <div className="p-5 rounded-2xl border border-primary/30 bg-primary/5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
                  <Sparkles className="h-4 w-4" />
                  Today&apos;s Adaptive Recommendation
                </div>
                <h4 className="text-lg font-title font-extrabold text-foreground">
                  Focus on {weakAreas.length > 0 ? weakAreas[0].domain : "Maths & Vocabulary"} Practice
                </h4>
                <p className="text-xs text-muted-foreground font-medium">
                  {weakAreas.length > 0
                    ? `Reinforce fundamental exercises in ${weakAreas.map((w) => w.domain).join(", ")} before advancing.`
                    : "Excellent overall proficiency! Maintain consistent daily practice quests."}
                </p>
              </div>

              {/* Weak & Strong Areas Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Strong Areas */}
                <div className="p-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 space-y-3">
                  <h4 className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Strong Areas (Mastery 80%+)
                  </h4>
                  {strongAreas.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Complete more quest attempts to unlock mastery highlights.</p>
                  ) : (
                    <div className="space-y-2">
                      {strongAreas.map((sa) => (
                        <div key={sa.domain} className="flex justify-between items-center text-xs font-bold p-2 rounded bg-card border border-emerald-500/20">
                          <span>{sa.domain}</span>
                          <span className="text-emerald-500">{Math.round(sa.averageAccuracy)}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Weak Areas */}
                <div className="p-5 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-3">
                  <h4 className="text-sm font-extrabold text-amber-600 dark:text-amber-400 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    Weak Areas (Needs Focus &lt; 65%)
                  </h4>
                  {weakAreas.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No weak areas identified! Student is maintaining strong accuracy across all domains.</p>
                  ) : (
                    <div className="space-y-2">
                      {weakAreas.map((wa) => (
                        <div key={wa.domain} className="flex justify-between items-center text-xs font-bold p-2 rounded bg-card border border-amber-500/20">
                          <span>{wa.domain}</span>
                          <span className="text-amber-500">{Math.round(wa.averageAccuracy)}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Full Learning Engine Cards */}
              <LearningEngineCard
                studentName={activeStudent?.name || "Student"}
                currentStreak={activeStudent?.currentStreak || 0}
                highestStreak={activeStudent?.highestStreak || 0}
                analytics={activeAnalytics}
                onUpdateDifficulty={handleUpdateDomainDifficulty}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: AI Worksheets & Approvals */}
      {activeTab === "ai-approval" && (
        <ParentAIApproval students={studentList} />
      )}

      {/* Tab 4: Analytics & Heatmap */}
      {activeTab === "analytics" && (
        <div className="space-y-8">
          {/* 30-Day Activity Heatmap */}
          <section className="p-6 rounded-2xl border border-border bg-card shadow-sm space-y-4">
            <ActivityHeatmap attempts={recentAttempts as unknown as Array<{ completedAt: string | Date; score: number; totalQuestions: number }>} daysCount={30} />
          </section>

          {/* Search History & Recent Attempts Log */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h2 className="text-xl font-title font-extrabold tracking-tight flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                Classroom Activity & Attempt Search History
              </h2>

              {/* Search input */}
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student or worksheet..."
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-border bg-card text-xs font-bold outline-none focus:border-primary"
                />
              </div>
            </div>

            {filteredAttempts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground font-medium">
                No attempt logs match your search query.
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
                      {filteredAttempts.map((attempt) => {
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

      {/* Tab 5: Worksheets & Export Printable */}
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
              <span>All Active Worksheets ({filteredWorksheets.length})</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredWorksheets.map((ws) => (
                <div key={ws.id} className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3 relative group">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                      {ws.gradeLevel} • {ws.subject}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExportModal({
                            isOpen: true,
                            mode: "worksheet",
                            worksheetTitle: ws.title,
                            worksheetContent: `<div className="space-y-4"><h2>${ws.title}</h2><p>${ws.description}</p><p>Questions Count: ${ws.questionsCount}</p></div>`,
                          })
                        }
                        className="text-muted-foreground hover:text-foreground p-1 transition-colors"
                        title="Export Printable Worksheet"
                      >
                        <Printer className="h-4 w-4 text-primary" />
                      </button>

                      <button
                        onClick={() => handleDeleteWorksheet(ws.id)}
                        className="text-muted-foreground hover:text-destructive p-1 transition-colors"
                        title="Delete Worksheet"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="font-title font-bold text-sm leading-snug">{ws.title}</h3>
                    <p className="text-xs text-muted-foreground line-clamp-2">{ws.description || "Standard worksheet quest."}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Settings & Theme Selector */}
      {activeTab === "settings" && (
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Kids Configuration Section */}
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6">
            <div className="space-y-1 border-b border-border pb-4">
              <h2 className="text-xl font-title font-extrabold tracking-tight flex items-center gap-2 text-foreground">
                <Sparkles className="h-5 w-5 text-primary" />
                Kids Information & Age Groups (Max 2 Kids)
              </h2>
              <p className="text-xs text-muted-foreground">Configure nicknames and age groups / grade levels for your children.</p>
            </div>

            {kidMsg && (
              <div className={`p-3 rounded-lg text-xs font-bold text-center ${
                kidMsg.type === "success" ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" : "bg-destructive/10 text-destructive border border-destructive/20"
              }`}>
                {kidMsg.text}
              </div>
            )}

            <div className="space-y-5">
              {studentList.map((kid, idx) => (
                <div key={kid.id} className="p-4 rounded-xl border border-border/80 bg-secondary/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground font-black text-xs">
                        #{idx + 1}
                      </span>
                      <h3 className="font-title font-extrabold text-sm text-foreground">{kid.name}&apos;s Profile</h3>
                    </div>
                    <span className="text-[10px] font-extrabold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                      {kid.totalXP} XP
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
                    <div className="space-y-1">
                      <label className="text-muted-foreground block text-[11px]">Nickname</label>
                      <input
                        type="text"
                        required
                        value={kid.name}
                        onChange={(e) => handleStudentChange(kid.id, "name", e.target.value)}
                        placeholder="Kid's Nickname..."
                        className="w-full p-2.5 rounded-lg border border-border bg-background outline-none focus:border-primary font-bold"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-muted-foreground block text-[11px]">Age Group / Grade Level</label>
                      <select
                        value={kid.grade}
                        onChange={(e) => handleStudentChange(kid.id, "grade", e.target.value)}
                        className="w-full p-2.5 rounded-lg border border-border bg-background outline-none focus:border-primary font-bold text-xs"
                      >
                        <option value="Junior Infants">Junior Infants (Age 4-5)</option>
                        <option value="Senior Infants">Senior Infants (Age 5-6)</option>
                        <option value="1st Class">1st Class (Age 6-7)</option>
                        <option value="2nd Class">2nd Class (Age 7-8)</option>
                        <option value="3rd Class">3rd Class (Age 8-9)</option>
                        <option value="4th Class">4th Class (Age 9-10)</option>
                        <option value="5th Class">5th Class (Age 10-11)</option>
                        <option value="6th Class">6th Class (Age 11-12)</option>
                        <option value="Grade 1">Grade 1</option>
                        <option value="Grade 2">Grade 2</option>
                        <option value="Grade 3">Grade 3</option>
                        <option value="Grade 4">Grade 4</option>
                        <option value="Grade 5">Grade 5</option>
                        <option value="Grade 6">Grade 6</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSavingKid[kid.id]}
                    onClick={() => handleSaveKid(kid.id)}
                    className="w-full sm:w-auto px-4 py-2 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground font-black text-xs shadow-xs transition-all flex items-center justify-center gap-1.5"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {isSavingKid[kid.id] ? "Saving..." : "Save Kid Info"}
                  </button>
                </div>
              ))}

              {studentList.length < 2 && (
                <form onSubmit={handleCreateKid} className="p-4 rounded-xl border border-dashed border-primary/40 bg-primary/5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Plus className="h-4 w-4 text-primary" />
                    <h3 className="font-title font-extrabold text-sm text-foreground">Add 2nd Kid Profile</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
                    <div className="space-y-1">
                      <label className="text-muted-foreground block text-[11px]">Nickname</label>
                      <input
                        type="text"
                        required
                        value={newKidName}
                        onChange={(e) => setNewKidName(e.target.value)}
                        placeholder="2nd Kid Nickname..."
                        className="w-full p-2.5 rounded-lg border border-border bg-background outline-none focus:border-primary font-bold"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-muted-foreground block text-[11px]">Age Group / Grade Level</label>
                      <select
                        value={newKidGrade}
                        onChange={(e) => setNewKidGrade(e.target.value)}
                        className="w-full p-2.5 rounded-lg border border-border bg-background outline-none focus:border-primary font-bold text-xs"
                      >
                        <option value="Junior Infants">Junior Infants (Age 4-5)</option>
                        <option value="Senior Infants">Senior Infants (Age 5-6)</option>
                        <option value="1st Class">1st Class (Age 6-7)</option>
                        <option value="2nd Class">2nd Class (Age 7-8)</option>
                        <option value="3rd Class">3rd Class (Age 8-9)</option>
                        <option value="4th Class">4th Class (Age 9-10)</option>
                        <option value="5th Class">5th Class (Age 10-11)</option>
                        <option value="6th Class">6th Class (Age 11-12)</option>
                        <option value="Grade 1">Grade 1</option>
                        <option value="Grade 2">Grade 2</option>
                        <option value="Grade 3">Grade 3</option>
                        <option value="Grade 4">Grade 4</option>
                        <option value="Grade 5">Grade 5</option>
                        <option value="Grade 6">Grade 6</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isCreatingKid}
                    className="w-full sm:w-auto px-4 py-2 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground font-black text-xs shadow-xs transition-all flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {isCreatingKid ? "Creating..." : "Create 2nd Kid Profile"}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* System Configuration & Theme Selector */}
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-8">
            <div className="space-y-1">
              <h2 className="text-xl font-title font-extrabold tracking-tight">System Configuration & Theme Selector</h2>
              <p className="text-xs text-muted-foreground">Manage your parent PIN, system theme, and accent colors.</p>
            </div>

            {/* Theme & Palette Selector */}
            <div className="space-y-4 border-b border-border pb-6">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <Palette className="h-4 w-4" />
                Theme & Palette Selector
              </h3>

              {/* Light / Dark Mode Toggle */}
              <div className="grid grid-cols-2 gap-3 max-w-sm">
                <button
                  type="button"
                  onClick={() => setDark(false)}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                    !isDark ? "border-primary bg-primary/10 text-primary shadow-xs font-black" : "border-border bg-secondary/30 text-muted-foreground"
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  Light Mode
                </button>

                <button
                  type="button"
                  onClick={() => setDark(true)}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                    isDark ? "border-primary bg-primary/10 text-primary shadow-xs font-black" : "border-border bg-secondary/30 text-muted-foreground"
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  Dark Mode
                </button>
              </div>

              {/* Accent Color Palette Switcher */}
              <div className="space-y-2 pt-2">
                <span className="text-xs font-bold text-muted-foreground block">Primary Color Accent:</span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {[
                    { name: "blue", label: "Ocean Blue", bg: "bg-blue-500" },
                    { name: "violet", label: "Royal Violet", bg: "bg-violet-500" },
                    { name: "emerald", label: "Emerald Green", bg: "bg-emerald-500" },
                    { name: "amber", label: "Golden Amber", bg: "bg-amber-500" },
                  ].map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setThemeColor(c.name as "blue" | "violet" | "emerald" | "amber")}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-extrabold transition-all ${
                        themeColor === c.name ? "border-primary bg-primary/10 text-primary shadow-xs" : "border-border bg-secondary/30 text-muted-foreground"
                      }`}
                    >
                      <div className={`h-3.5 w-3.5 rounded-full ${c.bg}`} />
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* System Settings Form */}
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
                  className="w-full p-2.5 rounded-lg border border-border bg-background outline-none focus:border-primary font-bold"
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
                <span className="text-foreground">Enable Audio Synthesizer</span>
                <input
                  type="checkbox"
                  checked={settings.volumeEnabled}
                  onChange={(e) => setSettings({ ...settings, volumeEnabled: e.target.checked })}
                  className="h-4 w-4 rounded accent-primary cursor-pointer"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-black shadow-md transition-all mt-4 text-sm"
              >
                Save Parent Settings
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
