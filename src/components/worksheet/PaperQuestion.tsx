import React from "react";
import { QuestionDefinition } from "@/types/worksheet.types";
import { LETTERS, blankLabel, blankOrder, paperInstruction } from "@/lib/paper-answers";
import { normalizeQuestionText } from "@/lib/worksheet-normalizer";

interface Props {
  number: number;
  question: QuestionDefinition;
  /** "print": answer boxes and writing lines; "screen": shows what to write on your own paper */
  variant: "print" | "screen";
}

const Box = ({ label, wide }: { label: string; wide?: boolean }) => (
  <span className="inline-flex items-center gap-1.5 align-middle">
    <span className="text-xs font-black">{label}</span>
    <span className={`inline-block h-8 ${wide ? "w-48" : "w-20"} border-2 border-foreground/70 rounded-md`} />
  </span>
);

const WriteLabel = ({ label }: { label: string }) => (
  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/30 text-[11px] font-black">
    write: {label}
  </span>
);

/** A question laid out for answering on paper, with the labels the photo reader looks for. */
export function PaperQuestion({ number, question: q, variant }: Props) {
  const print = variant === "print";
  const text = normalizeQuestionText(q as unknown as Record<string, unknown>);

  let body: React.ReactNode = null;
  switch (q.type) {
    case "MULTIPLE_CHOICE":
      body = (
        <div className="space-y-1">
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
            {(q.options || []).map((opt, i) => (
              <li key={`${i}-${opt}`} className="text-sm">
                <strong>{LETTERS[i]})</strong> {opt}
              </li>
            ))}
          </ol>
          {print ? <Box label={`${number}`} /> : <WriteLabel label={`${number} → a letter`} />}
        </div>
      );
      break;
    case "FILL_IN_BLANK": {
      const ids = blankOrder(q);
      const blanks = new Map((q.blanks || []).map((b) => [b.id, b]));
      let bare = 0;
      const parts = (q.template || "[blank1]").split(/(\[blank\d*\])/gi);
      body = (
        <p className="text-sm leading-loose">
          {parts.map((part, i) => {
            const m = part.match(/^\[(blank\d*)\]$/i);
            if (!m) return <span key={i}>{part}</span>;
            const id = m[1].toLowerCase() === "blank" ? `blank${++bare}` : m[1].toLowerCase();
            const idx = ids.indexOf(id);
            const label = blankLabel(number, Math.max(0, idx), ids.length);
            const blank = blanks.get(id);
            const hint = blank?.hint || (blank?.baseVerb ? `verb: ${blank.baseVerb}` : "");
            return (
              <span key={i} className="inline-flex items-center gap-1 mx-1">
                {print ? (
                  <span className="inline-flex items-end gap-1">
                    <span className="text-[10px] font-black">({label})</span>
                    <span className="inline-block w-36 border-b-2 border-foreground/70">&nbsp;</span>
                  </span>
                ) : (
                  <span className="font-black text-primary">[{label}]</span>
                )}
                {hint && <span className="text-[11px] text-muted-foreground">({hint})</span>}
              </span>
            );
          })}
        </p>
      );
      break;
    }
    case "NUMBER_INPUT":
      body = print ? (
        <div className="flex items-center gap-2">
          <Box label={`${number}`} wide />
          {q.unit && <span className="text-sm">{q.unit}</span>}
        </div>
      ) : (
        <WriteLabel label={`${number} → a number${q.unit ? ` (${q.unit})` : ""}`} />
      );
      break;
    case "MATCHING": {
      const right = q.rightOptions || [];
      body = (
        <div className="grid grid-cols-2 gap-6 text-sm">
          <ol className="space-y-2">
            {(q.pairs || []).map((p, i) => (
              <li key={p.id} className="flex items-center gap-2">
                {print ? <Box label={`${number}.${i + 1}`} /> : <span className="font-black text-primary">{number}.{i + 1}</span>}
                <span>{p.left}</span>
              </li>
            ))}
          </ol>
          <ul className="space-y-2">
            {right.map((r, i) => (
              <li key={`${i}-${r}`}>
                <strong>{LETTERS[i]})</strong> {r}
              </li>
            ))}
          </ul>
        </div>
      );
      break;
    }
    case "ORDERING":
      body = (
        <div className="space-y-2 text-sm">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {(q.items || []).map((item, i) => (
              <li key={`${i}-${item}`}>
                <strong>{LETTERS[i]})</strong> {item}
              </li>
            ))}
          </ul>
          {print ? <Box label={`${number}`} wide /> : <WriteLabel label={`${number} → letters in order`} />}
        </div>
      );
      break;
    default: {
      const minWords = (q as { minWords?: number }).minWords || 15;
      const lines = Math.min(12, Math.max(3, Math.ceil(minWords / 8)));
      body = print ? (
        <div className="space-y-6 pt-2">
          <span className="text-xs font-black">{number}</span>
          {Array.from({ length: lines }).map((_, i) => (
            <div key={i} className="border-b border-foreground/50" />
          ))}
        </div>
      ) : (
        <WriteLabel label={`${number} → full sentences${minWords ? ` (at least ${minWords} words)` : ""}`} />
      );
    }
  }

  return (
    <div className="space-y-2 break-inside-avoid py-3 border-b border-border/60">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-sm font-bold">
          <span className="text-primary mr-1.5">{number}.</span>
          {text}
        </h4>
        <span className="shrink-0 text-[10px] font-bold text-muted-foreground">{q.points} pts</span>
      </div>
      {!print && <p className="text-[11px] text-muted-foreground italic">{paperInstruction(q)}</p>}
      {body}
    </div>
  );
}
