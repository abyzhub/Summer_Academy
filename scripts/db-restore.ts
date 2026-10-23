import fs from "fs";
import path from "path";

const DB_PATH = path.join(process.cwd(), "prisma", "dev.db");
const BACKUP_DIR = path.join(process.cwd(), "prisma", "backups");

async function main() {
  if (!fs.existsSync(BACKUP_DIR)) {
    console.error("❌ Error: No backups directory found at prisma/backups/");
    process.exit(1);
  }

  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.startsWith("dev-backup-") && f.endsWith(".db"))
    .sort()
    .reverse();

  if (files.length === 0) {
    console.error("❌ Error: No backup files found in prisma/backups/");
    process.exit(1);
  }

  // Pick latest timestamped file or dev-backup-latest.db
  const targetBackupFile = files.includes("dev-backup-latest.db")
    ? "dev-backup-latest.db"
    : files[0];

  const backupFilePath = path.join(BACKUP_DIR, targetBackupFile);

  console.log("⚠️  Make sure the dev server is stopped before restoring, or it may keep writing to the old database.");

  // Backup current DB as safety fallback before restoring
  if (fs.existsSync(DB_PATH)) {
    const safetyCopy = path.join(BACKUP_DIR, "dev-pre-restore-safety.db");
    fs.copyFileSync(DB_PATH, safetyCopy);
  }

  // A leftover rollback journal belongs to the old database and would corrupt the restored one
  for (const suffix of ["-journal", "-wal", "-shm"]) {
    const sidecar = `${DB_PATH}${suffix}`;
    if (fs.existsSync(sidecar)) fs.rmSync(sidecar);
  }

  fs.copyFileSync(backupFilePath, DB_PATH);

  console.log(`✅ Database Restored Successfully!`);
  console.log(`📂 Restored From: prisma/backups/${targetBackupFile}`);
  console.log(`🎯 Active Database: prisma/dev.db`);
}

main().catch((err) => {
  console.error("❌ Restore failed:", err);
  process.exit(1);
});
