-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "source" TEXT NOT NULL DEFAULT 'SCREEN',
    "completedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorksheetAttempt_worksheetId_fkey" FOREIGN KEY ("worksheetId") REFERENCES "Worksheet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorksheetAttempt_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_WorksheetAttempt" ("answersJson", "completedAt", "elapsedTime", "id", "pointsEarned", "score", "studentId", "submissionId", "totalQuestions", "worksheetId") SELECT "answersJson", "completedAt", "elapsedTime", "id", "pointsEarned", "score", "studentId", "submissionId", "totalQuestions", "worksheetId" FROM "WorksheetAttempt";
DROP TABLE "WorksheetAttempt";
ALTER TABLE "new_WorksheetAttempt" RENAME TO "WorksheetAttempt";
CREATE UNIQUE INDEX "WorksheetAttempt_submissionId_key" ON "WorksheetAttempt"("submissionId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

