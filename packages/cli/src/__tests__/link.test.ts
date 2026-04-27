import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runBuild } from '../commands/build.js';
import { runLink } from '../commands/link.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const exampleRoot = path.resolve(__dirname, '../../../../examples/pr-review');

let tmpOut: string;
let tmpHome: string;

beforeEach(async () => {
  tmpOut = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-link-out-'));
  tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-link-home-'));
});

afterEach(async () => {
  await fs.rm(tmpOut, { recursive: true, force: true });
  await fs.rm(tmpHome, { recursive: true, force: true });
});

describe('skillet link', () => {
  it('先 build 再 link，能在 skillsHome 下创建软链', async () => {
    const bc = await runBuild({
      cwd: exampleRoot,
      entry: './skillet.ts',
      out: tmpOut,
    });
    expect(bc).toBe(0);

    const lc = await runLink({
      cwd: path.dirname(tmpOut),
      dir: path.basename(tmpOut),
      skillsHome: tmpHome,
    });
    expect(lc).toBe(0);

    const link = path.join(tmpHome, 'skills', 'pr-review');
    const stat = await fs.lstat(link);
    expect(stat.isSymbolicLink()).toBe(true);

    // 软链指向刚 build 的 out dir
    const real = await fs.readlink(link);
    const resolved = path.resolve(path.dirname(link), real);
    expect(resolved).toBe(tmpOut);
  });

  it('未构建的目录 link 返回 1', async () => {
    const empty = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-empty-'));
    try {
      const code = await runLink({
        cwd: path.dirname(empty),
        dir: path.basename(empty),
        skillsHome: tmpHome,
      });
      expect(code).toBe(1);
    } finally {
      await fs.rm(empty, { recursive: true, force: true });
    }
  });
});
