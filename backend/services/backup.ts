import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';
import { logError, logInfo, notifyCriticalAlert } from './logger.js';

export interface BackupEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
  verified: boolean;
}

const BACKUPS_DIR = path.join(env.dataDir, 'backups');

function formatBackupTimestamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}-${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}

export function verifySqliteBackupFile(backupPath: string): boolean {
  let tempDb: DatabaseSync | null = null;
  try {
    tempDb = new DatabaseSync(backupPath, { readOnly: true });
    const result = tempDb.prepare('PRAGMA integrity_check;').get() as { integrity_check?: string } | undefined;
    return result?.integrity_check === 'ok';
  } catch {
    return false;
  } finally {
    tempDb?.close();
  }
}

/** Creates an atomic online SQLite backup via VACUUM INTO and verifies integrity. */
export function createDatabaseBackup(): BackupEntry {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const db = getDb();
  const filename = `agilam-${formatBackupTimestamp(new Date())}.db`;
  const targetPath = path.join(BACKUPS_DIR, filename);

  // Escape single quotes for SQLite string literal
  const escapedPath = targetPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escapedPath}';`);

  const verified = verifySqliteBackupFile(targetPath);
  if (!verified) {
    throw new Error(`Backup integrity check failed for ${filename}`);
  }

  const stat = fs.statSync(targetPath);
  pruneOldBackups(env.backupRetentionCount);
  logInfo('DATABASE_BACKUP_CREATED', { filename, sizeBytes: stat.size, verified });

  return {
    filename,
    sizeBytes: stat.size,
    createdAt: stat.mtime.toISOString(),
    verified,
  };
}

function pruneOldBackups(retainCount: number): void {
  if (!fs.existsSync(BACKUPS_DIR)) return;
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.startsWith('agilam-') && f.endsWith('.db'))
    .map((f) => ({
      name: f,
      fullPath: path.join(BACKUPS_DIR, f),
      mtimeMs: fs.statSync(path.join(BACKUPS_DIR, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const stale of files.slice(retainCount)) {
    fs.unlinkSync(stale.fullPath);
  }
}

export function listBackups(): BackupEntry[] {
  if (!fs.existsSync(BACKUPS_DIR)) return [];
  return fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.startsWith('agilam-') && f.endsWith('.db'))
    .map((f) => {
      const fullPath = path.join(BACKUPS_DIR, f);
      const stat = fs.statSync(fullPath);
      return {
        filename: f,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
        verified: true,
      };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function getDirectoryUsage(dirPath: string): { bytes: number; files: number } {
  if (!fs.existsSync(dirPath)) return { bytes: 0, files: 0 };
  let bytes = 0;
  let files = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const sub = getDirectoryUsage(fullPath);
      bytes += sub.bytes;
      files += sub.files;
    } else if (entry.isFile()) {
      bytes += fs.statSync(fullPath).size;
      files += 1;
    }
  }
  return { bytes, files };
}

export function getStorageAndDbHealth() {
  const dbPath = path.join(env.dataDir, 'agilam.db');
  const dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  const uploadsUsage = getDirectoryUsage(env.uploadsDir);
  const backups = listBackups();

  let dbConnected = false;
  try {
    const row = getDb().prepare('SELECT 1 as ok').get() as { ok?: number } | undefined;
    dbConnected = row?.ok === 1;
  } catch {
    dbConnected = false;
  }

  return {
    dbConnected,
    dbSizeBytes,
    uploadsBytes: uploadsUsage.bytes,
    uploadsFileCount: uploadsUsage.files,
    backupsCount: backups.length,
    latestBackup: backups[0] || null,
    recentBackups: backups.slice(0, 7),
  };
}

let schedulerTimer: NodeJS.Timeout | null = null;

export function startBackupScheduler(): void {
  if (schedulerTimer) return;

  // Run an initial backup on startup if no backup exists within the current interval
  try {
    const existing = listBackups();
    const latestMs = existing[0] ? Date.parse(existing[0].createdAt) : 0;
    const intervalMs = env.backupIntervalHours * 60 * 60 * 1000;
    if (!latestMs || Date.now() - latestMs >= intervalMs) {
      createDatabaseBackup();
    }
  } catch (err) {
    logError('STARTUP_BACKUP_FAILED', err);
    void notifyCriticalAlert('STARTUP_BACKUP_FAILED', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  const intervalMs = env.backupIntervalHours * 60 * 60 * 1000;
  schedulerTimer = setInterval(() => {
    try {
      createDatabaseBackup();
    } catch (err) {
      logError('SCHEDULED_BACKUP_FAILED', err);
      void notifyCriticalAlert('SCHEDULED_BACKUP_FAILED', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }, intervalMs);
  schedulerTimer.unref();
}
