import React from "react";
import { getSettings } from "@/repositories/settings.repository";
import { getStudents } from "@/repositories/student.repository";
import { getWorksheets, getRecentAttempts, getAttemptsSince } from "@/repositories/worksheet.repository";
import { getStudentDomainAnalytics } from "@/repositories/analytics.repository";
import { ParentDashboard } from "@/components/ParentDashboard";
import { ParentPinGate } from "@/components/parent/ParentPinGate";
import { isParentAuthenticated } from "@/lib/parent-session";
import { getCurriculumStatus } from "@/repositories/curriculum.repository";

export const dynamic = "force-dynamic";

export default async function ParentPage() {
  // Nothing (PIN, analytics, attempts) is loaded or sent to the browser until the PIN is verified
  if (!(await isParentAuthenticated())) {
    return (
      <div className="w-full">
        <ParentPinGate />
      </div>
    );
  }

  // Fetch a day extra so every local calendar day of the 30-day heatmap is covered
  const heatmapSince = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
  const [settings, students, worksheets, recentAttempts, activityAttempts] = await Promise.all([
    getSettings(),
    getStudents(),
    getWorksheets(),
    getRecentAttempts(30),
    getAttemptsSince(heatmapSince),
  ]);

  // Fetch domain analytics for each student
  const studentAnalyticsList = await Promise.all(
    students.map((s) => getStudentDomainAnalytics(s.id))
  );
  const curriculumStatusList = await Promise.all(
    students.map((s) => {
      let completed: string[] = [];
      try {
        const parsed = JSON.parse(s.completedConcepts);
        if (Array.isArray(parsed)) completed = parsed.map(String);
      } catch {}
      return getCurriculumStatus(s.id, s.grade, completed);
    })
  );

  const serializedSettings = {
    newPin: "",
    systemName: settings.systemName,
    systemTheme: settings.systemTheme,
    volumeEnabled: settings.volumeEnabled,
    localNetworkAccess: settings.localNetworkAccess,
  };

  const serializedStudents = students.map((s, idx) => ({
    id: s.id,
    name: s.name,
    grade: s.grade,
    totalXP: s.totalXP,
    currentStreak: s.currentStreak || 0,
    highestStreak: s.highestStreak || 0,
    badgesCount: s.badges.length,
    analytics: (studentAnalyticsList[idx] || []).map((a) => ({
      id: a.id,
      domain: a.domain,
      accuracy: a.accuracy,
      averageAccuracy: a.averageAccuracy,
      recentAccuracy: a.recentAccuracy,
      totalTimeSeconds: a.totalTimeSeconds,
      avgTimeSeconds: a.avgTimeSeconds,
      attemptsCount: a.attemptsCount,
      totalXP: a.totalXP,
      currentStreak: a.currentStreak,
      highestStreak: a.highestStreak,
      difficulty: a.difficulty,
      recommendation: a.recommendation as import("@/components/learning/LearningEngineCard").DomainAnalyticItem["recommendation"],
      recReason: a.recReason,
    })),
    skills: (s.skillProgress || []).map((sp) => ({
      name: sp.skill.name,
      proficiency: sp.proficiency,
    })),
    curriculum: curriculumStatusList[idx],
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
        activityAttempts={activityAttempts.map((a) => ({
          completedAt: a.completedAt.toISOString(),
          score: a.score,
          totalQuestions: a.totalQuestions,
        }))}
      />
    </div>
  );
}
