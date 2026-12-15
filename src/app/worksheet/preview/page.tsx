import React from "react";
import { getWorksheetDefinitionById, getAllWorksheetDefinitions } from "@/lib/worksheet-loader";
import { WorksheetSession } from "@/components/WorksheetSession";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { isParentAuthenticated } from "@/lib/parent-session";
import { normalizeSection } from "@/lib/worksheet-normalizer";
import { toPublicSections } from "@/lib/worksheet-public";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{ id?: string }>;
}

export default async function WorksheetPreviewPage({ searchParams }: Props) {
  // Previewing is a parent tool; it would otherwise let kids browse every worksheet
  if (!(await isParentAuthenticated())) {
    redirect("/parent");
  }

  const { id } = await searchParams;
  const allDefinitions = getAllWorksheetDefinitions();
  const selectedId = id || allDefinitions[0]?.id || "ws_summer_mastery_5th";

  const definition = getWorksheetDefinitionById(selectedId) || allDefinitions[0];

  return (
    <div className="min-h-screen bg-background text-foreground py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top interactive toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-title font-extrabold text-base leading-tight">
                Worksheet Preview Engine
              </h1>
              <p className="text-xs text-muted-foreground">
                Interactive multi-section HTML worksheet preview
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {allDefinitions.map((ws) => (
              <Link
                key={ws.id}
                href={`/worksheet/preview?id=${ws.id}`}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 ${
                  ws.id === selectedId
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {ws.title}
              </Link>
            ))}
          </div>
        </div>

        {/* Worksheet Session Engine */}
        <WorksheetSession
          studentId="preview_student"
          studentName="Student Explorer"
          worksheetId={definition.id}
          worksheetTitle={definition.title}
          worksheetSubject={definition.subject}
          sections={toPublicSections(definition.sections.map((s) => normalizeSection(s)))}
          previewMode
        />
      </div>
    </div>
  );
}
