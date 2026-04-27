import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SkillValidationError } from '@skillet/core';
import { describe, expect, it } from 'vitest';
import { extractDefineSkillArg } from '../parse.js';

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

function fx(name: string): string {
  return path.join(fixturesDir, name);
}

describe('extractDefineSkillArg', () => {
  it('1. literal-only: 纯字面量解析成功', () => {
    const raw = extractDefineSkillArg(fx('literal-only.ts')) as Record<string, unknown>;
    expect(raw.name).toBe('pr-review');
    expect(raw.version).toBe('0.1.0');
    expect(raw.triggers).toEqual(['code review', '帮我 review']);
    expect(raw.allowedTools).toEqual(['Bash', 'Read']);
    expect(Array.isArray(raw.steps)).toBe(true);
    expect((raw.steps as unknown[]).length).toBe(2);
  });

  it('2. with-const: 本文件 const 引用解析成功', () => {
    const raw = extractDefineSkillArg(fx('with-const.ts')) as Record<string, unknown>;
    expect(raw.name).toBe('pr-review');
    expect(raw.version).toBe('0.1.0');
    expect(raw.triggers).toEqual(['code review']);
  });

  it('3. with-import: 跨文件 import const 解析成功', () => {
    const raw = extractDefineSkillArg(fx('with-import/main.ts')) as Record<string, unknown>;
    const steps = raw.steps as Array<Record<string, unknown>>;
    expect(steps[0]?.promptFile).toBe('./prompts/review.md');
    expect(steps[1]?.promptFile).toBe('./prompts/format.md');
  });

  it('4. with-as-const: as const / satisfies 标注解析成功', () => {
    const raw = extractDefineSkillArg(fx('with-as-const.ts')) as Record<string, unknown>;
    expect(raw.name).toBe('pr-review');
    expect(raw.description).toBe('审查 git diff，输出评审意见');
    expect(raw.triggers).toEqual(['code review']);
    expect((raw.steps as Array<Record<string, unknown>>)[0]?.kind).toBe('shell');
  });

  it('5. with-function-call: 函数调用抛 SkillValidationError', () => {
    expect(() => extractDefineSkillArg(fx('with-function-call.ts'))).toThrow(SkillValidationError);
  });

  it('6. with-let: let 绑定抛错', () => {
    expect(() => extractDefineSkillArg(fx('with-let.ts'))).toThrow(SkillValidationError);
  });

  it('7. missing-default-export: 没有 default export 抛错', () => {
    expect(() => extractDefineSkillArg(fx('missing-default-export.ts'))).toThrow(
      SkillValidationError,
    );
  });

  it('8. not-define-skill: 调用的不是 defineSkill 抛错', () => {
    expect(() => extractDefineSkillArg(fx('not-define-skill.ts'))).toThrow(SkillValidationError);
  });
});
