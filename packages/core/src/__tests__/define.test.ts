import { describe, expect, it } from 'vitest';
import { defineSkill, fromJSON } from '../define.js';
import { SkillValidationError } from '../errors.js';
import type { SkillIRInput } from '../schema.js';

const base: SkillIRInput = {
  name: 'pr-review',
  version: '0.1.0',
  description: '审查 git diff，输出评审意见',
  triggers: ['code review'],
  steps: [
    {
      id: 'diff',
      kind: 'shell',
      description: '取 diff',
      command: 'git diff',
    },
  ],
};

describe('defineSkill', () => {
  it('接受合法输入并返回带默认值的 IR', () => {
    const ir = defineSkill(base);
    expect(ir.schemaVersion).toBe(0);
    expect(ir.allowedTools).toEqual([]);
    expect(ir.files).toEqual([]);
    expect(ir.name).toBe('pr-review');
    expect(ir.steps).toHaveLength(1);
  });

  it('name 不符合规则时抛 SkillValidationError', () => {
    expect(() => defineSkill({ ...base, name: 'PR-Review' })).toThrow(SkillValidationError);
  });

  it('version 不是 semver 时抛错', () => {
    expect(() => defineSkill({ ...base, version: 'v1' })).toThrow(SkillValidationError);
  });

  it('description 过短时抛错', () => {
    expect(() => defineSkill({ ...base, description: 'short' })).toThrow(SkillValidationError);
  });

  it('triggers 为空时抛错', () => {
    expect(() => defineSkill({ ...base, triggers: [] })).toThrow(SkillValidationError);
  });

  it('steps 为空时抛错', () => {
    expect(() => defineSkill({ ...base, steps: [] })).toThrow(SkillValidationError);
  });

  it('shell step 缺 command 时抛错', () => {
    expect(() =>
      defineSkill({
        ...base,
        steps: [{ id: 'a', kind: 'shell', description: '缺 command' }],
      }),
    ).toThrow(SkillValidationError);
  });

  it('prompt step 缺 promptFile 时抛错', () => {
    expect(() =>
      defineSkill({
        ...base,
        steps: [{ id: 'a', kind: 'prompt', description: '缺 promptFile' }],
      }),
    ).toThrow(SkillValidationError);
  });

  it('非法 step.id 时抛错', () => {
    expect(() =>
      defineSkill({
        ...base,
        steps: [{ id: 'BadID', kind: 'shell', description: 'x', command: 'ls' }],
      }),
    ).toThrow(SkillValidationError);
  });

  it('SkillValidationError 携带 issues 字段路径', () => {
    try {
      defineSkill({ ...base, name: 'BAD' });
      throw new Error('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(SkillValidationError);
      const issues = (err as SkillValidationError).issues;
      expect(issues.length).toBeGreaterThan(0);
      expect(issues[0]?.path).toBe('name');
    }
  });
});

describe('fromJSON', () => {
  it('与 defineSkill 行为一致', () => {
    const ir = fromJSON(base);
    expect(ir.name).toBe('pr-review');
  });

  it('非法 JSON 抛 SkillValidationError', () => {
    expect(() => fromJSON({ foo: 'bar' })).toThrow(SkillValidationError);
  });
});
