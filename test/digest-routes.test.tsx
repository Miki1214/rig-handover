import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import type { DigestRow } from '../src/digest/types.js';

const configBase = {
  adapter: 'shim',
  installed: '2026-10-29T14:06:00+01:00',
  beatEverySeconds: 60,
};

function writeNight(dir: string, night: string, body: string) {
  writeFileSync(join(dir, `${night}.jsonl`), body);
}

describe('digest routes', () => {
  let dir = '';

  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = '';
  });

  function app() {
    dir = mkdtempSync(join(tmpdir(), 'rig-digest-'));
    return createApp({ ...configBase, runsDir: dir });
  }

  it('returns 200 and the same jobs in the same order on the page and the JSON', async () => {
    const rig = app();
    writeNight(
      dir,
      '2026-10-28',
      [
        '{"at":"2026-10-28T23:00:02+01:00","job":"rig/rotate-logs","status":"ok","owner":"lane-07"}',
        '{"at":"2026-10-28T23:00:06+01:00","job":"lane/sync","status":"ok","owner":"rook"}',
        '{"at":"2026-10-28T05:59:58+01:00","job":"lane/sy',
      ].join('\n'),
    );

    const page = await rig.request('/digest/2026-10-28');
    const html = await page.text();
    const api = await rig.request('/api/digest/2026-10-28');
    const body = (await api.json()) as { rows: DigestRow[]; badLines: number };

    expect(page.status).toBe(200);
    expect(api.status).toBe(200);
    expect(body.badLines).toBe(1);
    expect(body.rows.map((row) => row.job)).toEqual(['lane/sync', 'rig/rotate-logs']);
    expect(html.indexOf('lane/sync')).toBeGreaterThan(-1);
    expect(html.indexOf('lane/sync')).toBeLessThan(html.indexOf('rig/rotate-logs'));
  });

  it('returns 404 when the night file is missing', async () => {
    const rig = app();
    expect((await rig.request('/digest/2026-10-28')).status).toBe(404);
    expect((await rig.request('/api/digest/2026-10-28')).status).toBe(404);
  });

  it('renders nothing ran for an empty night', async () => {
    const rig = app();
    writeNight(dir, '2026-10-28', '');
    const page = await rig.request('/digest/2026-10-28');
    const html = await page.text();
    const body = (await (await rig.request('/api/digest/2026-10-28')).json()) as { rows: DigestRow[] };
    expect(page.status).toBe(200);
    expect(html).toContain('nothing ran');
    expect(body.rows).toEqual([]);
  });

  it('still renders a night that contains a bad line', async () => {
    const rig = app();
    writeNight(
      dir,
      '2026-10-28',
      '{"at":"2026-10-28T23:00:02+01:00","job":"rig/rotate-logs","status":"fail","owner":"lane-07","error":"disk full"}\n{',
    );
    const page = await rig.request('/digest/2026-10-28');
    const html = await page.text();
    expect(page.status).toBe(200);
    expect(html).toContain('rig/rotate-logs');
    expect(html).toContain('disk full');
    expect(html).toContain('class="warn"');
  });
});
