import { describe, expect, it } from 'vitest';
import { formatStats, runStats } from '../commands/stats.js';

const sample = {
  start: '2026-04-17',
  end: '2026-04-23',
  package: '@me/skillet-pr-review',
  downloads: [
    { downloads: 0, day: '2026-04-17' },
    { downloads: 2, day: '2026-04-18' },
    { downloads: 5, day: '2026-04-19' },
    { downloads: 12, day: '2026-04-20' },
    { downloads: 11, day: '2026-04-21' },
    { downloads: 8, day: '2026-04-22' },
    { downloads: 14, day: '2026-04-23' },
  ],
};

describe('formatStats', () => {
  it('包含包名、日期、合计', () => {
    const out = stripAnsi(formatStats(sample));
    expect(out).toContain('@me/skillet-pr-review');
    expect(out).toContain('2026-04-17');
    expect(out).toContain('2026-04-23');
    expect(out).toContain('合计（7 天）：');
    expect(out).toContain('52');
  });
});

describe('runStats', () => {
  it('请求 npm API 并打印结果，返回码 0', async () => {
    const captured: string[] = [];
    const code = await runStats(
      '@me/skillet-pr-review',
      {},
      {
        fetch: (async () => new Response(JSON.stringify(sample))) as unknown as typeof fetch,
        write: (msg) => captured.push(msg),
      },
    );
    expect(code).toBe(0);
    expect(captured.join('\n')).toContain('52');
  });

  it('API 非 2xx 返回码 1', async () => {
    const code = await runStats(
      'nope',
      {},
      {
        fetch: (async () => new Response('not found', { status: 404 })) as unknown as typeof fetch,
        write: () => {},
      },
    );
    expect(code).toBe(1);
  });

  it('网络抛错返回码 1', async () => {
    const code = await runStats(
      'x',
      {},
      {
        fetch: (async () => {
          throw new Error('ECONNRESET');
        }) as unknown as typeof fetch,
        write: () => {},
      },
    );
    expect(code).toBe(1);
  });
});

function stripAnsi(s: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: ANSI escape stripper.
  return s.replace(/\u001B\[[0-9;]*m/g, '');
}
