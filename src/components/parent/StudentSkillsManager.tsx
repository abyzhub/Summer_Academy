"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GraduationCap, Plus, Search, Sparkles, Star, Pause, Play, Trash2, Check, Loader2 } from "lucide-react";
import { SUBJECTS } from "@/lib/curriculum/frameworks";
import type { StudentSkillView, LibrarySkill } from "@/repositories/student-skill.repository";

interface Props {
  studentId: string;
  studentName: string;
  studentGrade: string;
  /** Called after skills change so server-rendered views (e.g. Learning Engine cards) can refresh */
  onSkillsChanged?: () => void;
}

interface SkillDraft {
  name: string;
  subject: string;
  description: string;
  difficulty: number;
  masteryThreshold: number;
  suggestedPrerequisites: string[];
  exampleQuestion: string;
}

const STATUS_STYLES: Record<string, string> = {
  MASTERED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  PAUSED: "bg-secondary text-muted-foreground border-border",
  LEARNING: "bg-primary/10 text-primary border-primary/30",
};

async function readError(res: Response, fallback: string) {
  const data = await res.json().catch(() => ({}));
  return (data as { error?: string }).error || fallback;
}

/**
 * Parent view of a child's skills: progress per subject, focus/pause controls, and adding skills
 * from the library or from a free-text description (turned into a skill by AI, reviewed before saving).
 */
export function StudentSkillsManager({ studentId, studentName, studentGrade, onSkillsChanged }: Props) {
  const [skills, setSkills] = useState<StudentSkillView[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add-skill state
  const [query, setQuery] = useState("");
  const [subjectHint, setSubjectHint] = useState("");
  const [results, setResults] = useState<LibrarySkill[]>([]);
  const [searching, setSearching] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState<SkillDraft | null>(null);
  const [draftFocus, setDraftFocus] = useState(true);
  const initialLoadRef = useRef(true);
  // Held in a ref so a new callback identity each render doesn't re-trigger loading
  const onSkillsChangedRef = useRef(onSkillsChanged);
  useEffect(() => {
    onSkillsChangedRef.current = onSkillsChanged;
  }, [onSkillsChanged]);

  const loadSkills = useCallback(async () => {
    try {
      const res = await fetch(`/api/parent/skills?studentId=${encodeURIComponent(studentId)}`);
      if (!res.ok) throw new Error(await readError(res, "Failed to load skills"));
      setSkills(await res.json());
      if (!initialLoadRef.current) onSkillsChangedRef.current?.();
      initialLoadRef.current = false;
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Failed to load skills" });
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    setLoading(true);
    setDraft(null);
    setResults([]);
    setQuery("");
    setMessage(null);
    void loadSkills();
  }, [loadSkills]);

  const updateSkill = async (id: string, body: { focus?: boolean; status?: string }) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/parent/skills/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await readError(res, "Failed to update skill"));
      await loadSkills();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Failed to update skill" });
    } finally {
      setBusyId(null);
    }
  };

  const removeSkill = async (skill: StudentSkillView) => {
    if (!confirm(`Remove "${skill.name}" from ${studentName}'s skills? Progress on it will be lost.`)) return;
    setBusyId(skill.id);
    try {
      const res = await fetch(`/api/parent/skills/${skill.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await readError(res, "Failed to remove skill"));
      await loadSkills();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Failed to remove skill" });
    } finally {
      setBusyId(null);
    }
  };

  const searchLibrary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    setMessage(null);
    setDraft(null);
    try {
      const res = await fetch(`/api/parent/skills/library?q=${encodeURIComponent(query.trim())}&studentId=${encodeURIComponent(studentId)}`);
      if (!res.ok) throw new Error(await readError(res, "Search failed"));
      setResults(await res.json());
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Search failed" });
    } finally {
      setSearching(false);
    }
  };

  const addFromLibrary = async (skill: LibrarySkill) => {
    setBusyId(skill.id);
    try {
      const res = await fetch("/api/parent/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, skillId: skill.id, focus: true }),
      });
      if (!res.ok) throw new Error(await readError(res, "Failed to add skill"));
      setSkills(await res.json());
      onSkillsChanged?.();
      setResults((prev) => prev.map((r) => (r.id === skill.id ? { ...r, alreadyAdded: true } : r)));
      setMessage({ type: "success", text: `Added "${skill.name}" as a focus skill for ${studentName}.` });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Failed to add skill" });
    } finally {
      setBusyId(null);
    }
  };

  const createDraft = async () => {
    if (query.trim().length < 3) {
      setMessage({ type: "error", text: "Describe the skill first, e.g. \"simple 2-digit multiplication\"." });
      return;
    }
    setDrafting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/parent/skills/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, text: query.trim(), subject: subjectHint || undefined }),
      });
      if (!res.ok) throw new Error(await readError(res, "Could not create the skill"));
      setDraft(await res.json());
      setDraftFocus(true);
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Could not create the skill" });
    } finally {
      setDrafting(false);
    }
  };

  const saveDraft = async () => {
    if (!draft) return;
    setDrafting(true);
    try {
      const res = await fetch("/api/parent/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          focus: draftFocus,
          custom: {
            name: draft.name,
            subject: draft.subject,
            description: draft.description,
            difficulty: draft.difficulty,
            masteryThreshold: draft.masteryThreshold,
            prerequisiteNames: draft.suggestedPrerequisites,
          },
        }),
      });
      if (!res.ok) throw new Error(await readError(res, "Failed to save skill"));
      setSkills(await res.json());
      onSkillsChanged?.();
      setMessage({ type: "success", text: `Added "${draft.name}" to ${studentName}'s skills. The next AI worksheet will include it.` });
      setDraft(null);
      setQuery("");
      setResults([]);
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Failed to save skill" });
    } finally {
      setDrafting(false);
    }
  };

  const bySubject = SUBJECTS.map((subject) => ({ subject, items: skills.filter((s) => s.subject === subject) })).filter(
    (g) => g.items.length > 0
  );

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-title font-extrabold tracking-tight">
            {studentName}&apos;s Skills <span className="text-xs font-bold text-muted-foreground">({studentGrade} baseline + your additions)</span>
          </h3>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        AI worksheets teach <strong>Focus</strong> skills first, then the next skill in each subject. A skill is mastered when its
        last 4–8 answers reach the target accuracy, and the next one unlocks.
      </p>

      {message && (
        <div
          className={`p-3 rounded-lg text-xs font-bold ${
            message.type === "success"
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              : "bg-destructive/10 text-destructive border border-destructive/20"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Add a skill */}
      <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
        <div className="text-xs font-extrabold text-primary flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Add a skill
        </div>
        <form onSubmit={searchLibrary} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g. "multiplication" or "simple 2-digit × 1-digit multiplication"'
            maxLength={200}
            className="flex-1 p-2.5 rounded-lg border border-border bg-background text-xs font-semibold outline-none focus:border-primary"
          />
          <select
            value={subjectHint}
            onChange={(e) => setSubjectHint(e.target.value)}
            className="p-2.5 rounded-lg border border-border bg-background text-xs font-bold"
            title="Subject (optional)"
          >
            <option value="">Subject: auto</option>
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={searching || query.trim().length < 2}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-border bg-card text-xs font-bold disabled:opacity-50"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Search library
          </button>
          <button
            type="button"
            onClick={createDraft}
            disabled={drafting || query.trim().length < 3}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-black disabled:opacity-50"
          >
            {drafting && !draft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Create with AI
          </button>
        </form>

        {results.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase text-muted-foreground">Library matches</div>
            {results.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-card border border-border text-xs">
                <div>
                  <div className="font-bold text-foreground">{r.name}</div>
                  <div className="text-muted-foreground">
                    {r.subject} · {r.framework === "custom" ? "Custom" : r.gradeLevel}
                    {r.description ? ` · ${r.description}` : ""}
                  </div>
                </div>
                {r.alreadyAdded ? (
                  <span className="text-emerald-600 font-bold flex items-center gap-1 shrink-0">
                    <Check className="h-3.5 w-3.5" /> Added
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => addFromLibrary(r)}
                    disabled={busyId === r.id}
                    className="shrink-0 px-2.5 py-1.5 rounded-md bg-primary text-primary-foreground font-black disabled:opacity-50"
                  >
                    Add
                  </button>
                )}
              </div>
            ))}
            <div className="text-[11px] text-muted-foreground">Not quite right? Use &quot;Create with AI&quot; to make a skill from your description.</div>
          </div>
        )}

        {draft && (
          <div className="p-3 rounded-lg bg-card border border-border space-y-3 text-xs">
            <div className="text-[10px] font-extrabold uppercase text-muted-foreground">Review the new skill</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-bold text-muted-foreground">Name</span>
                <input
                  value={draft.name}
                  maxLength={80}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full p-2 rounded-md border border-border bg-background font-semibold"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-muted-foreground">Subject</span>
                <select
                  value={draft.subject}
                  onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                  className="w-full p-2 rounded-md border border-border bg-background font-semibold"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="font-bold text-muted-foreground">What the child should be able to do</span>
              <textarea
                value={draft.description}
                maxLength={300}
                rows={2}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full p-2 rounded-md border border-border bg-background font-semibold"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-bold text-muted-foreground">Difficulty (1–10)</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={draft.difficulty}
                  onChange={(e) => setDraft({ ...draft, difficulty: Number(e.target.value) })}
                  className="w-full p-2 rounded-md border border-border bg-background font-semibold"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-muted-foreground">Mastery target (%)</span>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={draft.masteryThreshold}
                  onChange={(e) => setDraft({ ...draft, masteryThreshold: Number(e.target.value) })}
                  className="w-full p-2 rounded-md border border-border bg-background font-semibold"
                />
              </label>
            </div>
            {draft.exampleQuestion && (
              <div className="text-muted-foreground">
                <strong>Example question:</strong> {draft.exampleQuestion}
              </div>
            )}
            {draft.suggestedPrerequisites.length > 0 && (
              <div className="text-muted-foreground">
                <strong>Builds on:</strong> {draft.suggestedPrerequisites.join(", ")}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 font-bold">
                <input type="checkbox" checked={draftFocus} onChange={(e) => setDraftFocus(e.target.checked)} className="accent-primary" />
                Focus (teach this first)
              </label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setDraft(null)} className="px-3 py-2 rounded-md border border-border font-bold">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveDraft}
                  disabled={drafting || !draft.name.trim()}
                  className="px-3 py-2 rounded-md bg-primary text-primary-foreground font-black disabled:opacity-50"
                >
                  Add to {studentName}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Skills by subject */}
      {loading ? (
        <div className="py-6 text-center text-xs text-muted-foreground">Loading skills…</div>
      ) : bySubject.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
          No skills yet. There is no built-in curriculum for {studentGrade} yet, so add the skills you want above.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bySubject.map(({ subject, items }) => (
            <div key={subject} className="p-3 rounded-xl border border-border/80 bg-secondary/20 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary">{subject}</span>
                <span className="text-[10px] font-bold text-muted-foreground">
                  {items.filter((i) => i.status === "MASTERED").length}/{items.length} mastered
                </span>
              </div>
              {items.map((s) => (
                <div key={s.id} className={`p-2.5 rounded-lg border bg-card text-xs space-y-1.5 ${s.isNext ? "border-primary/50" : "border-border"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-bold text-foreground flex items-center gap-1.5 flex-wrap">
                        {s.focus && <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />}
                        {s.name}
                        {s.isNext && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-primary text-primary-foreground">Next up</span>
                        )}
                        {s.addedBy === "PARENT" && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-amber-500/15 text-amber-600 border border-amber-500/30">
                            Added
                          </span>
                        )}
                      </div>
                      <div className="text-muted-foreground">
                        {s.recentTotal === 0
                          ? `Not practised yet · target ${s.masteryThreshold}%`
                          : `Recent ${s.recentCorrect}/${s.recentTotal} (${s.recentPct}%) · target ${s.masteryThreshold}%`}
                        {s.status === "LEARNING" && !s.prerequisitesMet &&
                          (s.focus ? " · earlier skills not mastered yet (taught anyway: Focus)" : " · waiting on earlier skills")}
                      </div>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${STATUS_STYLES[s.status]}`}>
                      {s.status === "LEARNING" ? "Learning" : s.status === "MASTERED" ? "Mastered" : "Paused"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => updateSkill(s.id, { focus: !s.focus })}
                      className="flex items-center gap-1 px-2 py-1 rounded-md border border-border font-bold hover:bg-secondary disabled:opacity-50"
                      title={s.focus ? "Remove focus" : "Focus: teach this first and more often"}
                    >
                      <Star className={`h-3 w-3 ${s.focus ? "fill-amber-500 text-amber-500" : ""}`} />
                      {s.focus ? "Unfocus" : "Focus"}
                    </button>
                    {s.status === "PAUSED" ? (
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => updateSkill(s.id, { status: "LEARNING" })}
                        className="flex items-center gap-1 px-2 py-1 rounded-md border border-border font-bold hover:bg-secondary disabled:opacity-50"
                      >
                        <Play className="h-3 w-3" /> Resume
                      </button>
                    ) : s.status === "LEARNING" ? (
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => updateSkill(s.id, { status: "PAUSED" })}
                        className="flex items-center gap-1 px-2 py-1 rounded-md border border-border font-bold hover:bg-secondary disabled:opacity-50"
                      >
                        <Pause className="h-3 w-3" /> Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => updateSkill(s.id, { status: "LEARNING" })}
                        className="flex items-center gap-1 px-2 py-1 rounded-md border border-border font-bold hover:bg-secondary disabled:opacity-50"
                        title="Practise this skill again"
                      >
                        <Play className="h-3 w-3" /> Practise again
                      </button>
                    )}
                    {s.addedBy === "PARENT" && (
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => removeSkill(s)}
                        className="ml-auto flex items-center gap-1 px-2 py-1 rounded-md text-destructive font-bold hover:bg-destructive/10 disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
