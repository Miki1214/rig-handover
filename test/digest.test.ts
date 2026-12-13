import { describe, expect, it } from 'vitest';
import { readNight } from '../src/digest/types.js';

describe('readNight on runs/2026-10-28.jsonl', () => {
  const digest = readNight('runs', '2026-10-28');

  it('returns 5 jobs and 1 bad line', () => {
    expect(digest.badLines).toBe(1);
    expect(digest.rows).toHaveLength(5);
    expect(digest.rows.map((row) => row.job)).toEqual([
      'digest/render',
      'fixtures/refresh',
      'lane/sync',
      'notes/backup',
      'rig/rotate-logs',
    ]);
  });

  it('keeps a null owner and counts retries without throwing', () => {
    const render = digest.rows.find((row) => row.job === 'digest/render');
    const refresh = digest.rows.find((row) => row.job === 'fixtures/refresh');
    const backup = digest.rows.find((row) => row.job === 'notes/backup');
    expect(render?.owner).toBeNull();
    expect(refresh).toMatchObject({
      owner: 'rook',
      runs: 4,
      retries: 3,
      lastStatus: 'ok',
      lastError: null,
      firstAt: '2026-10-29T01:30:00+01:00',
      lastAt: '2026-10-29T01:37:00+01:00',
    });
    expect(backup).toMatchObject({
      owner: 'lane-07',
      runs: 1,
      retries: 0,
      lastStatus: 'fail',
      lastError: 'quota exceeded',
    });
  });
});
