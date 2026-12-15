"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, ImagePlus, Loader2, Printer, RotateCcw, Send, X, AlertTriangle, BookOpen, Pencil } from "lucide-react";
import { StudentAnswersMap, WorksheetSection } from "@/types/worksheet.types";
import { numberQuestions } from "@/lib/paper-answers";
import { isInstructionText } from "@/lib/worksheet-normalizer";
import { PaperQuestion } from "@/components/worksheet/PaperQuestion";
import { QuestionRenderer } from "@/components/worksheet/QuestionRenderer";

const MAX_PHOTOS = 4;
const MAX_EDGE_PX = 1600;

interface Props {
  studentId: string;
  worksheetId: string;
  sections: WorksheetSection[];
  printed: boolean; // true: worksheet was printed; false: questions shown on screen, answers on plain paper
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (answers: StudentAnswersMap) => void;
  onSwitchToScreen: () => void;
}

interface ScanResult {
  answers: StudentAnswersMap;
  uncertainQuestionIds: string[];
  display: Record<string, string>;
  aiEnabled: boolean;
}

/** Shrinks a camera photo to a sensible size and re-encodes it as JPEG (which also drops location metadata). */
async function preparePhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (blob) return blob;
  } catch {
    // Fall back to the original file (e.g. formats the browser can't decode)
  }
  return file;
}

/**
 * Paper mode: the child works on paper (printed sheet or plain paper), photographs their answers at the end,
 * checks what was read (fixing any answer, with unclear ones opened for them), then submits. Photos are never stored.
 */
export function PaperModeSession({ studentId, worksheetId, sections, printed, isSubmitting, error, onSubmit, onSwitchToScreen }: Props) {
  const [photos, setPhotos] = useState<Array<{ file: File; url: string }>>([]);
  const [reading, setReading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [answers, setAnswers] = useState<StudentAnswersMap>({});
  // Questions open for fixing; unclear readings start open, any other one opens on "Fix"
  const [editing, setEditing] = useState<Set<string>>(new Set());

  const numbered = numberQuestions(sections);

  // Release preview URLs on unmount (removed photos are released immediately)
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const removePhoto = (url: string) => {
    URL.revokeObjectURL(url);
    setPhotos((prev) => prev.filter((x) => x.url !== url));
  };

  const addPhotos = (files: FileList | null) => {
    if (!files) return;
    setScanError(null);
    const added = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPhotos((prev) => {
      const next = [...prev, ...added];
      next.slice(MAX_PHOTOS).forEach((p) => URL.revokeObjectURL(p.url));
      return next.slice(0, MAX_PHOTOS);
    });
  };

  const readAnswers = async () => {
    if (photos.length === 0) return;
    setReading(true);
    setScanError(null);
    try {
      const form = new FormData();
      form.append("studentId", studentId);
      for (const p of photos) form.append("photos", await preparePhoto(p.file), "answers.jpg");
      const res = await fetch(`/api/worksheets/${worksheetId}/paper-scan`, { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not read your answers. Try another photo.");
      setScan(data);
      setAnswers(data.answers);
      setEditing(new Set(data.aiEnabled ? data.uncertainQuestionIds : numbered.map((n) => n.question.id)));
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Could not read your answers");
    } finally {
      setReading(false);
    }
  };

  const retakePhotos = () => {
    setScan(null);
    setAnswers({});
    setEditing(new Set());
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]);
  };

  // ---------- Review: check what was read and fix anything that was misread ----------
  if (scan) {
    const uncertain = new Set(scan.uncertainQuestionIds);
    return (
      <div className="space-y-5">
        <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 text-xs font-semibold space-y-1">
          <div className="font-black text-primary text-sm">Check your answers</div>
          {scan.aiEnabled ? (
            <p>
              Here is what we read from your paper. Nothing is marked yet. Compare each answer with your paper and tap{" "}
              <strong>Fix</strong> on any that we got wrong.
              {uncertain.size > 0 && ` We weren't sure about ${uncertain.size} answer${uncertain.size === 1 ? "" : "s"}, so ${uncertain.size === 1 ? "it's" : "they're"} already open for you.`}
            </p>
          ) : (
            <p>Answer reading isn&apos;t switched on, so please copy each answer from your paper.</p>
          )}
        </div>

        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {photos.map((p, i) => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer" title="Open photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Page ${i + 1}`} className="h-24 w-20 object-cover rounded-lg border border-border hover:ring-2 hover:ring-primary" />
              </a>
            ))}
          </div>
        )}

        {(error || scanError) && (
          <div className="p-3 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 text-xs font-bold">{error || scanError}</div>
        )}

        <div className="space-y-3">
          {numbered.map(({ number, question }) =>
            editing.has(question.id) ? (
              <div
                key={question.id}
                className={`p-4 rounded-xl border-2 space-y-3 ${uncertain.has(question.id) ? "border-amber-500/50 bg-amber-500/5" : "border-primary/40 bg-primary/5"}`}
              >
                <div className="flex items-start gap-2 text-sm font-bold">
                  {uncertain.has(question.id) ? (
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <Pencil className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  )}
                  <span>
                    {number}. {question.text}
                  </span>
                </div>
                {scan.aiEnabled && (
                  <p className="text-[11px] text-muted-foreground">
                    We read: <span className="font-mono font-bold">{scan.display[question.id] || "—"}</span>
                  </p>
                )}
                <QuestionRenderer
                  question={question}
                  value={answers[question.id]}
                  onChange={(val) => setAnswers((prev) => ({ ...prev, [question.id]: val }))}
                />
              </div>
            ) : (
              <div key={question.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card text-xs">
                <span className="font-bold">
                  {number}. {question.text}
                </span>
                <span className="flex items-center gap-2 shrink-0 max-w-[55%]">
                  <span className="font-mono font-bold text-right">{scan.display[question.id] || "—"}</span>
                  <button
                    type="button"
                    onClick={() => setEditing((prev) => new Set(prev).add(question.id))}
                    className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1 font-bold text-muted-foreground hover:text-foreground hover:bg-secondary"
                  >
                    <Pencil className="h-3 w-3" /> Fix
                  </button>
                </span>
              </div>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <button type="button" onClick={retakePhotos} className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground">
            <RotateCcw className="h-4 w-4" /> Retake photos
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onSubmit(answers)}
            className="flex items-center gap-1.5 rounded-full bg-primary py-2.5 px-6 text-sm font-black text-primary-foreground shadow-md disabled:opacity-50"
          >
            Submit Quest <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // ---------- Working on paper, then photos ----------
  return (
    <div className="space-y-5">
      <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 text-xs font-semibold space-y-2">
        <div className="font-black text-primary text-sm flex items-center gap-1.5">
          <BookOpen className="h-4 w-4" /> Paper mode
        </div>
        {printed ? (
          <p>Answer every question on your printed sheet in pen. When you&apos;re done, take a photo of each page below.</p>
        ) : (
          <p>
            Read the questions here and write your answers on paper. Next to each answer, write its number (like <strong>3</strong>,{" "}
            <strong>5a</strong> or <strong>7.2</strong>). For lettered answers write a capital letter. When you&apos;re done, take a photo of your paper below.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {printed && (
            <a
              href={`/student/${studentId}/worksheet/${worksheetId}/print`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-primary underline"
            >
              <Printer className="h-3.5 w-3.5" /> Open printable sheet
            </a>
          )}
          <button type="button" onClick={onSwitchToScreen} className="font-bold text-muted-foreground underline">
            Do it on screen instead
          </button>
        </div>
      </div>

      {!printed && (
        <div className="space-y-4">
          {sections.map((sec) => {
            const qs = numbered.filter((n) => sec.questions.some((q) => q.id === n.question.id));
            if (qs.length === 0) return null;
            const passage = sec.passage && !isInstructionText(sec.passage) ? sec.passage : null;
            return (
              <section key={sec.id} className="space-y-1">
                <h3 className="text-sm font-extrabold text-primary">{sec.title}</h3>
                {passage && <p className="text-sm italic leading-relaxed border-l-2 border-primary/40 pl-3 py-1">{passage}</p>}
                {qs.map(({ number, question }) => (
                  <PaperQuestion key={question.id} number={number} question={question} variant="screen" />
                ))}
              </section>
            );
          })}
        </div>
      )}

      <div className="p-4 rounded-xl border-2 border-dashed border-border space-y-3">
        <div className="text-sm font-black flex items-center gap-1.5">
          <Camera className="h-4 w-4 text-primary" /> Finished? Photograph your answers
        </div>
        <p className="text-[11px] text-muted-foreground">
          Up to {MAX_PHOTOS} photos. Lay the paper flat in good light and fit the whole page in the picture.
        </p>

        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {photos.map((p, i) => (
              <div key={p.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Page ${i + 1}`} className="h-24 w-20 object-cover rounded-lg border border-border" />
                <button
                  type="button"
                  onClick={() => removePhoto(p.url)}
                  className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-destructive text-white flex items-center justify-center"
                  title="Remove photo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {scanError && <div className="p-2.5 rounded-lg bg-destructive/10 text-destructive text-xs font-bold">{scanError}</div>}

        <div className="flex flex-wrap gap-2">
          {photos.length < MAX_PHOTOS && (
            <label className="flex items-center gap-1.5 cursor-pointer rounded-lg border border-border bg-card px-3 py-2.5 text-xs font-bold hover:bg-secondary">
              <ImagePlus className="h-4 w-4" />
              {photos.length === 0 ? "Take photo" : "Add another page"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={(e) => {
                  addPhotos(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          <button
            type="button"
            onClick={readAnswers}
            disabled={photos.length === 0 || reading}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-xs font-black text-primary-foreground disabled:opacity-50"
          >
            {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {reading ? "Reading your answers…" : "Read my answers"}
          </button>
        </div>
      </div>
    </div>
  );
}
