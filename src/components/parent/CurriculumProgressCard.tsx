import React from "react";
import { GraduationCap } from "lucide-react";
import type { CurriculumDomainStatus } from "@/repositories/curriculum.repository";

interface Props {
  studentName: string;
  status: CurriculumDomainStatus[];
}

/** Shows, per subject, the skill the next AI worksheet will teach and how close the child is to mastering it. */
export function CurriculumProgressCard({ studentName, status }: Props) {
  if (status.length === 0) return null;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <GraduationCap className="h-5 w-5 text-primary" />
        <h3 className="text-lg font-title font-extrabold tracking-tight">Curriculum Progress: {studentName}</h3>
      </div>
      <p className="text-xs text-muted-foreground">
        AI worksheets teach the next skill in each subject. A skill is mastered when the last {status[0].minQuestions}+ answers on it
        (up to 8) reach its target accuracy; the next skill then unlocks.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {status.map((s) => {
          const pct = s.recentTotal > 0 ? Math.round((s.recentCorrect / s.recentTotal) * 100) : 0;
          const needsMore = Math.max(0, s.minQuestions - s.recentTotal);
          return (
            <div key={s.domain} className="p-3 rounded-xl border border-border/80 bg-secondary/30 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold uppercase text-[10px] tracking-wider text-primary">{s.domain}</span>
                <span className="text-[10px] font-bold text-muted-foreground">{s.masteredCount} mastered</span>
              </div>
              <div className="font-bold text-foreground">{s.skillName}</div>
              {s.isTracked ? (
                <>
                  <div className="h-2 w-full rounded-full bg-secondary overflow-hidden border border-border/40">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                  <div className="text-muted-foreground font-medium">
                    {s.recentTotal === 0
                      ? `Not practised yet · target ${s.threshold}%`
                      : `Recent: ${s.recentCorrect}/${s.recentTotal} (${pct}%) · target ${s.threshold}%` +
                        (needsMore > 0 ? ` · ${needsMore} more question${needsMore === 1 ? "" : "s"} needed` : "")}
                  </div>
                </>
              ) : (
                <div className="text-muted-foreground font-medium">No detailed curriculum for this grade yet; general practice.</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
