"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import { DomainAnalyticItem } from "@/components/learning/LearningEngineCard";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  mode: "report" | "worksheet";
  systemName?: string;
  studentName?: string;
  studentGrade?: string;
  studentXP?: number;
  analytics?: DomainAnalyticItem[];
  worksheetTitle?: string;
  worksheetContent?: string;
}

export function ExportReportModal({
  isOpen,
  onClose,
  mode,
  systemName = "Summer Academy",
  studentName = "Student Explorer",
  studentGrade = "5th Class",
  studentXP = 0,
  analytics = [],
  worksheetTitle = "Printable Quest Worksheet",
  worksheetContent = "",
}: Props) {
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-card border border-border w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border bg-secondary/30 print:hidden">
          <div className="flex items-center gap-2 font-bold text-sm text-foreground">
            <Printer className="h-4 w-4 text-primary" />
            <span>{mode === "report" ? "Export Student Progress Report" : `Export Printable: ${worksheetTitle}`}</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-extrabold shadow-sm transition-all"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Content Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 text-foreground print:p-0 print:space-y-4">
          {mode === "report" ? (
            <div className="space-y-6">
              {/* Report Header */}
              <div className="border-b border-border pb-4 flex justify-between items-start">
                <div>
                  <h1 className="text-2xl font-title font-black tracking-tight">{studentName} - {systemName} Progress Report</h1>
                  <p className="text-xs text-muted-foreground font-bold">Grade: {studentGrade} • Generated on {new Date().toLocaleDateString()}</p>
                </div>
                <div className="text-right">
                  <span className="text-lg font-black text-primary block">{studentXP} Total XP</span>
                  <span className="text-xs text-muted-foreground font-bold">Level {Math.floor(studentXP / 100) + 1}</span>
                </div>
              </div>

              {/* Analytics & Recommendation Summary Table */}
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-primary">Domain Mastery & Adaptive Recommendations</h3>
                <div className="border border-border rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-secondary/40 border-b border-border text-[10px] text-muted-foreground uppercase font-bold">
                      <tr>
                        <th className="p-3">Domain</th>
                        <th className="p-3">Average Accuracy</th>
                        <th className="p-3">Difficulty Level</th>
                        <th className="p-3">Recommendation</th>
                        <th className="p-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border font-semibold">
                      {analytics.map((item) => (
                        <tr key={item.domain}>
                          <td className="p-3 font-bold">{item.domain}</td>
                          <td className="p-3">{Math.round(item.averageAccuracy)}%</td>
                          <td className="p-3">{item.difficulty}</td>
                          <td className="p-3 font-bold text-primary">{item.recommendation}</td>
                          <td className="p-3 text-[11px] text-muted-foreground">{item.recReason || "--"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="text-center text-[10px] text-muted-foreground pt-4 border-t border-border font-bold">
                {systemName} • Official Learning Engine Report
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="border-b border-border pb-4">
                <h1 className="text-2xl font-title font-black">{worksheetTitle}</h1>
                <p className="text-xs text-muted-foreground font-bold">Student: {studentName} ({studentGrade})</p>
              </div>

              <div
                className="prose dark:prose-invert max-w-none text-sm leading-relaxed"
                dangerouslySetInnerHTML={{ __html: worksheetContent || "<p>Printable worksheet content ready.</p>" }}
              />

              <div className="text-center text-[10px] text-muted-foreground pt-4 border-t border-border font-bold">
                {systemName} • Interactive Worksheet Engine
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
