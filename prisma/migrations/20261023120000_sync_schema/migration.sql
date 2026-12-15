-- AlterTable
ALTER TABLE "LessonPlan" ADD COLUMN "jsonPlan" TEXT;

-- CreateTable
CREATE TABLE "DomainAnalytics" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "accuracy" REAL NOT NULL DEFAULT 0.0,
    "averageAccuracy" REAL NOT NULL DEFAULT 0.0,
    "totalTimeSeconds" INTEGER NOT NULL DEFAULT 0,
    "avgTimeSeconds" INTEGER NOT NULL DEFAULT 0,
    "attemptsCount" INTEGER NOT NULL DEFAULT 0,
    "totalXP" INTEGER NOT NULL DEFAULT 0,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "highestStreak" INTEGER NOT NULL DEFAULT 0,
    "difficulty" TEXT NOT NULL DEFAULT 'Intermediate',
    "recommendation" TEXT NOT NULL DEFAULT 'Keep same',
    "recReason" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DomainAnalytics_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIWorksheet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "gradeLevel" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    "htmlContent" TEXT NOT NULL,
    "jsonDefinition" TEXT NOT NULL,
    "answerKey" TEXT NOT NULL,
    "rubric" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AIWorksheet_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AILog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "service" TEXT NOT NULL,
    "studentId" TEXT,
    "prompt" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "tokensUsed" INTEGER,
    "model" TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "WorksheetDraft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "worksheetId" TEXT NOT NULL,
    "answersJson" TEXT NOT NULL,
    "elapsedTime" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorksheetDraft_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorksheetDraft_worksheetId_fkey" FOREIGN KEY ("worksheetId") REFERENCES "Worksheet" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Student" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'Ireland',
    "curriculum" TEXT NOT NULL DEFAULT 'Irish Primary Curriculum',
    "nativeLanguage" TEXT NOT NULL DEFAULT 'English',
    "englishProficiency" TEXT NOT NULL DEFAULT 'Native',
    "parentTeachingPreference" TEXT NOT NULL DEFAULT 'High rigor with non-fiction stories and creative challenges',
    "preferredThemes" TEXT NOT NULL DEFAULT '["Space Exploration", "Ancient History", "Ocean & Wildlife"]',
    "currentStrengths" TEXT NOT NULL DEFAULT '["Reading Comprehension", "Vocabulary"]',
    "currentWeaknesses" TEXT NOT NULL DEFAULT '["Long Division", "Punctuation"]',
    "difficultyPreference" TEXT NOT NULL DEFAULT 'One notch above school grade level',
    "currentProgression" TEXT NOT NULL DEFAULT 'Grade 5 Standard Mastery & Acceleration',
    "completedConcepts" TEXT NOT NULL DEFAULT '["Basic Multiplication", "Noun & Verb Identification", "Capitalization"]',
    "conceptsNotYetIntroduced" TEXT NOT NULL DEFAULT '["Calculus", "Subjunctive Mood", "Organic Chemistry"]',
    "totalXP" INTEGER NOT NULL DEFAULT 0,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "highestStreak" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Student" ("createdAt", "grade", "id", "name", "totalXP", "updatedAt") SELECT "createdAt", "grade", "id", "name", "totalXP", "updatedAt" FROM "Student";
DROP TABLE "Student";
ALTER TABLE "new_Student" RENAME TO "Student";
CREATE TABLE "new_Worksheet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "gradeLevel" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "assignedStudentId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Worksheet" ("createdAt", "description", "gradeLevel", "id", "subject", "title", "updatedAt") SELECT "createdAt", "description", "gradeLevel", "id", "subject", "title", "updatedAt" FROM "Worksheet";
DROP TABLE "Worksheet";
ALTER TABLE "new_Worksheet" RENAME TO "Worksheet";
CREATE TABLE "new_WorksheetAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "worksheetId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "totalQuestions" INTEGER NOT NULL,
    "elapsedTime" INTEGER NOT NULL DEFAULT 0,
    "pointsEarned" INTEGER NOT NULL DEFAULT 0,
    "submissionId" TEXT,
    "answersJson" TEXT,
    "completedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorksheetAttempt_worksheetId_fkey" FOREIGN KEY ("worksheetId") REFERENCES "Worksheet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorksheetAttempt_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_WorksheetAttempt" ("completedAt", "id", "score", "studentId", "totalQuestions", "worksheetId") SELECT "completedAt", "id", "score", "studentId", "totalQuestions", "worksheetId" FROM "WorksheetAttempt";
DROP TABLE "WorksheetAttempt";
ALTER TABLE "new_WorksheetAttempt" RENAME TO "WorksheetAttempt";
CREATE UNIQUE INDEX "WorksheetAttempt_submissionId_key" ON "WorksheetAttempt"("submissionId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "DomainAnalytics_studentId_domain_key" ON "DomainAnalytics"("studentId", "domain");

-- CreateIndex
CREATE UNIQUE INDEX "WorksheetDraft_studentId_worksheetId_key" ON "WorksheetDraft"("studentId", "worksheetId");

