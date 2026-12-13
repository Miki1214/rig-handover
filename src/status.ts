import { readdirSync } from 'node:fs';
import type { RigConfig } from './config.js';
import { readNight, type StatusCounts } from './digest/types.js';
import { lastBeat, type Beat } from './heartbeat.js';

export type NightOnDisk = { night: string } & StatusCounts;

export type Status = {
  adapter: string;
  installed: string;
  lastBeat: Beat | null;
  nights: NightOnDisk[];
};

// Nights on disk = runs/<YYYY-MM-DD>.jsonl, newest first.
export function nightsOnDisk(runsDir: string): NightOnDisk[] {
  try {
    return readdirSync(runsDir)
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f))
      .map((f) => f.slice(0, 10))
      .sort()
      .reverse()
      .map((night) => {
        const { counts } = readNight(runsDir, night);
        return { night, ...counts };
      });
  } catch {
    return [];
  }
}

export function readStatus(config: RigConfig): Status {
  return {
    adapter: config.adapter,
    installed: config.installed,
    lastBeat: lastBeat(),
    nights: nightsOnDisk(config.runsDir),
  };
}
