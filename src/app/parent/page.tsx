import React from "react";
import { getSettings } from "@/repositories/settings.repository";
import { getStudents } from "@/repositories/student.repository";
import { getWorksheets, getRecentAttempts } from "@/repositories/worksheet.repository";
import { ParentDashboard } from "@/components/ParentDashboard";

export const dynamic = "force-dynamic";

export default async function ParentPage() {
  const [settings, students, worksheets, recentAttempts] = await Promise.all([
    getSettings(),
    getStudents(),
    getWorksheets(),
    getRecentAttempts(20),
  ]);

  // Clean data models to make them serializable for Client Component
  const serializedSettings = {
    parentPin: settings.parentPin,
    systemName: settings.systemName,
    systemTheme: settings.systemTheme,
    volumeEnabled: settings.volumeEnabled,
    localNetworkAccess: settings.localNetworkAccess,
  };

  const serializedStudents = students.map((s) => ({
    id: s.id,
    name: s.name,
    grade: s.grade,
    totalXP: s.totalXP,
    badgesCount: s.badges.length,
  }));

  const serializedWorksheets = worksheets.map((w) => ({
    id: w.id,
    title: w.title,
    description: w.description || "",
    gradeLevel: w.gradeLevel,
    subject: w.subject,
    questionsCount: w.questions.length,
    attemptsCount: w.attempts.length,
  }));

  const serializedAttempts = recentAttempts.map((a) => ({
    id: a.id,
    studentName: a.student.name,
    worksheetTitle: a.worksheet.title,
    score: a.score,
    totalQuestions: a.totalQuestions,
    completedAt: a.completedAt.toISOString(),
  }));

  return (
    <div className="w-full">
      <ParentDashboard
        initialSettings={serializedSettings}
        students={serializedStudents}
        initialWorksheets={serializedWorksheets}
        recentAttempts={serializedAttempts}
      />
    </div>
  );
}
