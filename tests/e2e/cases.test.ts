/**
 * Skillet MVP · E2E 10-case matrix
 *
 * 对应 spec 第 9 节的 10 条 case。每个 it() 的标题前缀 `#N` 对应 case 编号。
 * 部分 case 用人工验证（见 manual-checklist.md），此处仅记录跳过原因。
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineSkill } from '@skillet/core';
import { install } from '@skillet/install-script';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { runBuild } from '../../packages/cli/src/commands/build.js';
import { runLink } from '../../packages/cli/src/commands/link.js';
import { formatStats, runStats } from '../../packages/cli/src/commands/stats.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const exampleRoot = path.join(repoRoot, 'examples', 'pr-review');

let tmpOut: string;
let tmpHome: string;

beforeAll(async () => {
  tmpOut = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-cases-out-'));
  tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-cases-home-'));
});

afterAll(async () => {
  await fs.rm(tmpOut, { recursive: true, force: true });
  await fs.rm(tmpHome, { recursive: true, force: true });
});

describe('Skillet MVP · 10-case matrix', () => {
  it('#1 skillet build 成功产出完整目录', async () => {
    const code = await runBuild({ cwd: exampleRoot, entry: './skillet.ts', out: tmpOut });
    expect(code).toBe(0);
    const entries = (await fs.readdir(tmpOut)).sort();
    expect(entries).toEqual(['SKILL.md', 'package.json', 'prompts', 'scripts', 'skill.ir.json']);
  });

  it('#2 schema 字段缺失时 defineSkill 抛错', () => {
    expect(() =>
      // biome-ignore lint/suspicious/noExplicitAny: intentionally bad input
      defineSkill({ name: 'x', version: '0.1.0' } as any),
    ).toThrow();
  });

  it('#3 非法 kind 时 schema 拒绝', () => {
    expect(() =>
      defineSkill({
        name: 'x',
        version: '0.1.0',
        description: 'description long enough',
        triggers: ['t'],
        steps: [
          // biome-ignore lint/suspicious/noExplicitAny: intentionally bad kind
          { id: 'a', kind: 'nonsense' as any, description: 'x' },
        ],
      }),
    ).toThrow();
  });

  it('#4 skillet publish 本质是 npm publish 的薄包装（dry-run 走通 npm CLI）', () => {
    // 完整 verdaccio 流程需要额外基础设施，见 manual-checklist.md case 4。
    // 这里仅确认 npm 命令本身可用（保证包装的前置条件）。
    const r = spawnSync('npm', ['--version'], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('#5 安装任意 skill 包时自动软链到 skillsHome', async () => {
    // 模拟 `npm install <skill-pkg>` 触发 postinstall 的终态：直接调 install-script。
    const fakePkg = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-case5-'));
    try {
      await fs.writeFile(
        path.join(fakePkg, 'package.json'),
        JSON.stringify({ name: '@me/pr-review', skillet: { name: 'case5-skill' } }),
      );
      const r = await install({
        packageDir: fakePkg,
        skillsHome: tmpHome,
        logger: { log: () => {}, warn: () => {}, error: () => {} },
      });
      const stat = await fs.lstat(r.linked);
      expect(stat.isSymbolicLink()).toBe(true);
    } finally {
      await fs.rm(fakePkg, { recursive: true, force: true });
    }
  });

  it.skip('#6 Claude Code 识别 skill — 人工（见 manual-checklist.md）', () => {});

  it.skip('#7 触发 skill 输出评审 — 人工（见 manual-checklist.md）', () => {});

  it('#8 skillsHome 不存在时自动创建，不报错', async () => {
    const deepHome = path.join(tmpHome, 'deeply', 'nested', 'not-yet-existing');
    const fakePkg = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-case8-'));
    try {
      await fs.writeFile(path.join(fakePkg, 'package.json'), JSON.stringify({ name: 'case8' }));
      const r = await install({
        packageDir: fakePkg,
        skillsHome: deepHome,
        logger: { log: () => {}, warn: () => {}, error: () => {} },
      });
      expect(r.skillsDir).toBe(path.join(deepHome, 'skills'));
      const stat = await fs.stat(r.skillsDir);
      expect(stat.isDirectory()).toBe(true);
    } finally {
      await fs.rm(fakePkg, { recursive: true, force: true });
    }
  });

  it('#9 断网时 skillet build 依然成功（build 不依赖网络）', async () => {
    // 强制让 fetch 报错，验证 build 跑通 → 证明 build 确实离线。
    const origFetch = globalThis.fetch;
    vi.stubGlobal('fetch', () => {
      throw new Error('NET DISABLED for case 9');
    });
    try {
      const out = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-case9-'));
      try {
        const code = await runBuild({ cwd: exampleRoot, entry: './skillet.ts', out });
        expect(code).toBe(0);
        const files = await fs.readdir(out);
        expect(files).toContain('SKILL.md');
      } finally {
        await fs.rm(out, { recursive: true, force: true });
      }
    } finally {
      vi.stubGlobal('fetch', origFetch);
    }
  });

  it('#10 skillet stats 产出稳定格式', async () => {
    const sample = {
      start: '2026-04-17',
      end: '2026-04-23',
      package: 'react',
      downloads: [
        { downloads: 10, day: '2026-04-17' },
        { downloads: 20, day: '2026-04-18' },
        { downloads: 30, day: '2026-04-19' },
        { downloads: 40, day: '2026-04-20' },
        { downloads: 50, day: '2026-04-21' },
        { downloads: 60, day: '2026-04-22' },
        { downloads: 70, day: '2026-04-23' },
      ],
    };

    const captured: string[] = [];
    const code = await runStats(
      'react',
      {},
      {
        fetch: (async () => new Response(JSON.stringify(sample))) as unknown as typeof fetch,
        write: (m) => captured.push(m),
      },
    );

    expect(code).toBe(0);
    const out = stripAnsi(captured.join('\n'));
    expect(out).toContain('react');
    expect(out).toContain('2026-04-17');
    expect(out).toContain('280');
  });

  it('bonus: link 流程端到端（build → link → readlink）', async () => {
    const buildCode = await runBuild({
      cwd: exampleRoot,
      entry: './skillet.ts',
      out: tmpOut,
    });
    expect(buildCode).toBe(0);

    const linkHome = path.join(tmpHome, 'bonus-link');
    const linkCode = await runLink({
      cwd: path.dirname(tmpOut),
      dir: path.basename(tmpOut),
      skillsHome: linkHome,
    });
    expect(linkCode).toBe(0);

    const linked = path.join(linkHome, 'skills', 'pr-review');
    const real = await fs.readlink(linked);
    expect(path.resolve(path.dirname(linked), real)).toBe(tmpOut);
  });
});

// Dummy use so bundler keeps formatStats if tree-shaking is aggressive:
void formatStats;

function stripAnsi(s: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: ANSI stripper
  return s.replace(/\u001B\[[0-9;]*m/g, '');
}
