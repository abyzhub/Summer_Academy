import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const DB_PATH = path.join(process.cwd(), "prisma", "dev.db");
const BACKUP_DIR = path.join(process.cwd(), "prisma", "backups");

async function main() {
  if (!fs.existsSync(DB_PATH)) {
    console.error("❌ Error: prisma/dev.db file not found!");
    process.exit(1);
  }

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFileName = `dev-backup-${timestamp}.db`;
  const backupFilePath = path.join(BACKUP_DIR, backupFileName);
  const latestBackupPath = path.join(BACKUP_DIR, "dev-backup-latest.db");

  // VACUUM INTO takes a consistent snapshot even while the app is running
  // (a plain file copy can capture a half-written database)
  const prisma = new PrismaClient();
  try {
    await prisma.$executeRawUnsafe(`VACUUM INTO '${backupFilePath.replace(/'/g, "''")}'`);
  } finally {
    await prisma.$disconnect();
  }
  fs.copyFileSync(backupFilePath, latestBackupPath);

  const stats = fs.statSync(backupFilePath);
  const sizeMb = (stats.size / (1024 * 1024)).toFixed(2);

  console.log(`✅ Database Backup Successful!`);
  console.log(`📁 Backup File: prisma/backups/${backupFileName} (${sizeMb} MB)`);
  console.log(`⭐ Latest Copy: prisma/backups/dev-backup-latest.db`);
}

main().catch((err) => {
  console.error("❌ Backup failed:", err);
  process.exit(1);
});
