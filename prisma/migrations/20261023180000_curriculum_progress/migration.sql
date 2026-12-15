-- CreateTable
CREATE TABLE "CurriculumProgress" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "questionsAttempted" INTEGER NOT NULL DEFAULT 0,
    "questionsCorrect" INTEGER NOT NULL DEFAULT 0,
    "recentResults" TEXT NOT NULL DEFAULT '',
    "mastered" BOOLEAN NOT NULL DEFAULT false,
    "masteredAt" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CurriculumProgress_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DomainAnalytics" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "accuracy" REAL NOT NULL DEFAULT 0.0,
    "averageAccuracy" REAL NOT NULL DEFAULT 0.0,
    "recentAccuracy" REAL NOT NULL DEFAULT 0.0,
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
INSERT INTO "new_DomainAnalytics" ("accuracy", "attemptsCount", "averageAccuracy", "avgTimeSeconds", "currentStreak", "difficulty", "domain", "highestStreak", "id", "recReason", "recommendation", "studentId", "totalTimeSeconds", "totalXP", "updatedAt") SELECT "accuracy", "attemptsCount", "averageAccuracy", "avgTimeSeconds", "currentStreak", "difficulty", "domain", "highestStreak", "id", "recReason", "recommendation", "studentId", "totalTimeSeconds", "totalXP", "updatedAt" FROM "DomainAnalytics";
DROP TABLE "DomainAnalytics";
ALTER TABLE "new_DomainAnalytics" RENAME TO "DomainAnalytics";
CREATE UNIQUE INDEX "DomainAnalytics_studentId_domain_key" ON "DomainAnalytics"("studentId", "domain");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "CurriculumProgress_studentId_skillId_key" ON "CurriculumProgress"("studentId", "skillId");

