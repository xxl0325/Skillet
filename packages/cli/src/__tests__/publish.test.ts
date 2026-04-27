import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPublishCommand } from '../commands/publish.js';

describe('buildPublishCommand', () => {
  it('默认 cwd/dist + npm publish', () => {
    const r = buildPublishCommand({ cwd: '/project' });
    expect(r.cmd).toBe('npm');
    expect(r.args).toEqual(['publish']);
    expect(r.cwd).toBe(path.resolve('/project', 'dist'));
  });

  it('--dry-run 追加标志', () => {
    const r = buildPublishCommand({ cwd: '/project', dryRun: true });
    expect(r.args).toEqual(['publish', '--dry-run']);
  });

  it('自定义 --dir', () => {
    const r = buildPublishCommand({ cwd: '/project', dir: './out' });
    expect(r.cwd).toBe(path.resolve('/project', 'out'));
  });

  it('绝对 --dir 覆盖 cwd', () => {
    const r = buildPublishCommand({ cwd: '/project', dir: '/abs/out' });
    expect(r.cwd).toBe('/abs/out');
  });
});
