import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readNight, type DigestRow, type NightDigest } from './types.js';

export function isNight(night: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(night);
}

/** The night file, or null when the name is not a date or the file is absent. */
export function loadNight(runsDir: string, night: string): NightDigest | null {
  if (!isNight(night)) return null;
  if (!existsSync(join(runsDir, `${night}.jsonl`))) return null;
  return readNight(runsDir, night);
}

export function rowMarked(row: DigestRow): boolean {
  return row.retries >= 3 || row.failed || row.lastStatus === 'fail';
}
