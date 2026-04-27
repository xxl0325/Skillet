import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runBuild } from '../commands/build.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const exampleRoot = path.resolve(__dirname, '../../../../examples/pr-review');

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-e2e-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('skillet build (e2e)', () => {
  it('builds examples/pr-review into a complete skill directory', async () => {
    const code = await runBuild({
      cwd: exampleRoot,
      entry: './skillet.ts',
      out: tmpDir,
    });

    expect(code).toBe(0);

    const entries = await fs.readdir(tmpDir);
    expect(entries.sort()).toEqual([
      'SKILL.md',
      'package.json',
      'prompts',
      'scripts',
      'skill.ir.json',
    ]);

    const skillMd = await fs.readFile(path.join(tmpDir, 'SKILL.md'), 'utf8');
    expect(skillMd).toContain('name: pr-review');
    expect(skillMd).toContain('# Pr Review');

    const pkg = JSON.parse(await fs.readFile(path.join(tmpDir, 'package.json'), 'utf8'));
    expect(pkg.name).toBe('@skillet/example-pr-review');
    expect(pkg.version).toBe('0.1.0');
    expect(pkg.skillet.name).toBe('pr-review');
    expect(pkg.scripts.postinstall).toBe('node scripts/install.js');
    expect(pkg.type).toBe('module');

    const ir = JSON.parse(await fs.readFile(path.join(tmpDir, 'skill.ir.json'), 'utf8'));
    expect(ir.steps).toHaveLength(3);
    expect(ir.steps[0].id).toBe('diff');

    const review = await fs.readFile(path.join(tmpDir, 'prompts', 'review.md'), 'utf8');
    expect(review).toContain('Review Prompt');

    const installJs = await fs.readFile(path.join(tmpDir, 'scripts', 'install.js'), 'utf8');
    expect(installJs.startsWith('#!/usr/bin/env node')).toBe(true);
    expect(installJs).toContain('@skillet/install-script');
    expect(installJs).toContain("import { install } from '@skillet/install-script'");
  });

  it('returns exit code 1 on schema violation', async () => {
    const badDir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-bad-'));
    try {
      const src = [
        "import { defineSkill } from '@skillet/core';",
        'export default defineSkill({',
        "  name: 'BAD-NAME',",
        "  version: '0.1.0',",
        "  description: 'description long enough',",
        "  triggers: ['x'],",
        "  steps: [{ id: 'a', kind: 'shell', description: 'x', command: 'ls' }],",
        '});',
      ].join('\n');
      await fs.writeFile(path.join(badDir, 'skillet.ts'), src);
      const code = await runBuild({ cwd: badDir, entry: './skillet.ts', out: tmpDir });
      expect(code).toBe(1);
    } finally {
      await fs.rm(badDir, { recursive: true, force: true });
    }
  });

  it('returns exit code 1 on static eval failure (function call)', async () => {
    const badDir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-bad2-'));
    try {
      const src = [
        "import { defineSkill } from '@skillet/core';",
        "function getName() { return 'ok'; }",
        'export default defineSkill({',
        '  name: getName(),',
        "  version: '0.1.0',",
        "  description: 'description long enough',",
        "  triggers: ['x'],",
        "  steps: [{ id: 'a', kind: 'shell', description: 'x', command: 'ls' }],",
        '});',
      ].join('\n');
      await fs.writeFile(path.join(badDir, 'skillet.ts'), src);
      const code = await runBuild({ cwd: badDir, entry: './skillet.ts', out: tmpDir });
      expect(code).toBe(1);
    } finally {
      await fs.rm(badDir, { recursive: true, force: true });
    }
  });
});
