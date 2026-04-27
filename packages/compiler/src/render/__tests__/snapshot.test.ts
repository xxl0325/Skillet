import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineSkill } from '@skillet/core';
import { describe, expect, it } from 'vitest';
import type { CompiledFile } from '../../compile.js';
import { renderPackageJson, renderSkill, renderSkillMd } from '../index.js';

function getFile(files: CompiledFile[], target: string): CompiledFile {
  const f = files.find((x) => x.path === target);
  if (!f) throw new Error(`expected file not emitted: ${target}`);
  return f;
}

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

const demoIR = defineSkill({
  name: 'pr-review',
  version: '0.1.0',
  description: '审查 git diff，输出评审意见',
  triggers: ['code review', '帮我 review'],
  allowedTools: ['Bash', 'Read'],
  steps: [
    {
      id: 'diff',
      kind: 'shell',
      description: '取 diff',
      command: 'git diff',
      output: 'DIFF',
    },
    {
      id: 'review',
      kind: 'prompt',
      description: '生成评审意见',
      promptFile: './prompts/review.md',
      inputs: { DIFF: 'diff.output' },
    },
    {
      id: 'format',
      kind: 'prompt',
      description: '格式化输出',
      promptFile: './prompts/format.md',
    },
  ],
  files: ['./prompts/review.md', './prompts/format.md'],
});

describe('renderSkillMd', () => {
  it('匹配快照', () => {
    expect(renderSkillMd(demoIR)).toMatchInlineSnapshot(`
      "---
      name: pr-review
      description: 审查 git diff，输出评审意见
      allowed-tools: Bash, Read
      ---

      # Pr Review

      当用户说 "code review"、"帮我 review" 时激活。

      ## 步骤

      ### 1. 取 diff (shell)

      运行以下命令（步骤 id: \`diff\`）：
      \`\`\`bash
      git diff
      \`\`\`

      输出绑定到 \`DIFF\`。

      ### 2. 生成评审意见 (prompt)

      按 \`./prompts/review.md\` 中的提示词执行（步骤 id: \`review\`）。

      输入：
        - \`DIFF\`: diff.output

      ### 3. 格式化输出 (prompt)

      按 \`./prompts/format.md\` 中的提示词执行（步骤 id: \`format\`）。
      "
    `);
  });
});

describe('renderPackageJson', () => {
  it('无 meta 时用 IR 派生默认值', () => {
    const json = JSON.parse(renderPackageJson(demoIR));
    expect(json.name).toBe('skillet-pr-review');
    expect(json.version).toBe('0.1.0');
    expect(json.description).toBe('审查 git diff，输出评审意见');
    expect(json.scripts.postinstall).toBe('node scripts/install.js');
    expect(json.type).toBe('module');
    expect(json.skillet).toEqual({
      name: 'pr-review',
      version: '0.1.0',
      schemaVersion: 0,
    });
    expect(json.dependencies['@skillet/install-script']).toBeDefined();
  });

  it('meta 覆盖默认值', () => {
    const json = JSON.parse(
      renderPackageJson(demoIR, {
        name: '@me/pr-review',
        version: '0.2.0',
        author: 'me',
        license: 'MIT',
        installScriptVersion: '^1.0.0',
      }),
    );
    expect(json.name).toBe('@me/pr-review');
    expect(json.version).toBe('0.2.0');
    expect(json.author).toBe('me');
    expect(json.license).toBe('MIT');
    expect(json.dependencies['@skillet/install-script']).toBe('^1.0.0');
  });
});

describe('renderSkill', () => {
  it('产物清单与 plan 第 7.4 节完全一致', () => {
    const files = renderSkill(demoIR, {
      projectRoot: path.join(fixturesDir, 'pr-review'),
    });
    const paths = files.map((f) => f.path).sort();
    expect(paths).toEqual([
      'SKILL.md',
      'package.json',
      'prompts/format.md',
      'prompts/review.md',
      'scripts/install.js',
      'skill.ir.json',
    ]);
  });

  it('skill.ir.json 内容是合法 JSON 且等于原 IR', () => {
    const files = renderSkill(demoIR, {
      projectRoot: path.join(fixturesDir, 'pr-review'),
    });
    const irFile = getFile(files, 'skill.ir.json');
    const parsed = JSON.parse(String(irFile.contents));
    expect(parsed).toEqual(demoIR);
  });

  it('scripts/install.js 包含 shebang 和 @skillet/install-script', () => {
    const files = renderSkill(demoIR, {
      projectRoot: path.join(fixturesDir, 'pr-review'),
    });
    const script = getFile(files, 'scripts/install.js');
    const text = String(script.contents);
    expect(text.startsWith('#!/usr/bin/env node')).toBe(true);
    expect(text.includes('@skillet/install-script')).toBe(true);
    expect(text).toContain("import { install } from '@skillet/install-script'");
  });

  it('prompts 文件内容来自 projectRoot', () => {
    const files = renderSkill(demoIR, {
      projectRoot: path.join(fixturesDir, 'pr-review'),
    });
    const review = getFile(files, 'prompts/review.md');
    expect(String(review.contents)).toContain('Review Prompt');
  });

  it('支持注入 readFile 回调做测试', () => {
    const files = renderSkill(demoIR, {
      projectRoot: '/virtual',
      readFile: (abs) => `// virtual: ${abs}\n`,
    });
    const review = getFile(files, 'prompts/review.md');
    expect(String(review.contents)).toContain('virtual');
  });
});
