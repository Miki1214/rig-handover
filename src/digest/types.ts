import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type JobStatus = 'ok' | 'retry' | 'fail';

/** One job over a night. `owner` stays null when the log says null; the page shows `—`. */
export type DigestRow = {
  job: string;
  owner: string | null;
  runs: number;
  retries: number;
  lastStatus: JobStatus;
  lastError: string | null;
  firstAt: string;
  lastAt: string;
  /** True when any line for this job was `fail`, so the page can mark it. */
  failed: boolean;
};

export type StatusCounts = { ok: number; retry: number; fail: number };

export type NightDigest = {
  rows: DigestRow[];
  badLines: number;
  counts: StatusCounts;
};

type Event = {
  at: string;
  job: string;
  status: JobStatus;
  owner: string | null;
  error?: string;
  index: number;
};

const STATUSES: readonly JobStatus[] = ['ok', 'retry', 'fail'];

function parseLine(line: string, index: number): Event | null {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  if (value === null || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.at !== 'string' || typeof row.job !== 'string') return null;
  if (typeof row.status !== 'string' || !STATUSES.includes(row.status as JobStatus)) return null;
  if (!('owner' in row) || (row.owner !== null && typeof row.owner !== 'string')) return null;
  if ('error' in row && row.error !== undefined && typeof row.error !== 'string') return null;
  const event: Event = {
    at: row.at,
    job: row.job,
    status: row.status as JobStatus,
    owner: row.owner,
    index,
  };
  if (typeof row.error === 'string') event.error = row.error;
  if (Number.isNaN(Date.parse(row.at))) return null;
  return event;
}

/**
 * Read `runs/<night>.jsonl` into one row per job.
 * A line that does not parse is counted and skipped. The night still returns.
 */
export function readNight(runsDir: string, night: string): NightDigest {
  const text = readFileSync(join(runsDir, `${night}.jsonl`), 'utf8');
  const counts: StatusCounts = { ok: 0, retry: 0, fail: 0 };
  let badLines = 0;
  const byJob = new Map<string, Event[]>();

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (line.trim() === '') continue;
    const event = parseLine(line, i);
    if (!event) {
      badLines += 1;
      continue;
    }
    counts[event.status] += 1;
    const list = byJob.get(event.job);
    if (list) list.push(event);
    else byJob.set(event.job, [event]);
  }

  const rows: DigestRow[] = [...byJob.entries()]
    .map(([job, events]) => {
      const ordered = [...events].sort((a, b) => {
        const byTime = Date.parse(a.at) - Date.parse(b.at);
        return byTime !== 0 ? byTime : a.index - b.index;
      });
      const first = ordered[0];
      const last = ordered[ordered.length - 1];
      if (!first || !last) {
        throw new Error(`no events for ${job}`);
      }
      return {
        job,
        owner: last.owner,
        runs: ordered.length,
        retries: ordered.filter((event) => event.status === 'retry').length,
        lastStatus: last.status,
        lastError: last.error ?? null,
        firstAt: first.at,
        lastAt: last.at,
        failed: ordered.some((event) => event.status === 'fail'),
      };
    })
    .sort((a, b) => a.job.localeCompare(b.job));

  return { rows, badLines, counts };
}
