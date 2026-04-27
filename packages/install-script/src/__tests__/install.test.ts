import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { install, resolveSkillName, resolveSkillsHome } from '../install.js';

const silentLogger = { log: () => {}, warn: () => {}, error: () => {} };

let skillsHome: string;
let pkgDir: string;

async function writePkg(dir: string, content: Record<string, unknown>): Promise<void> {
  await fs.writeFile(path.join(dir, 'package.json'), JSON.stringify(content, null, 2));
}

beforeEach(async () => {
  skillsHome = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-home-'));
  pkgDir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-pkg-'));
});

afterEach(async () => {
  await fs.rm(skillsHome, { recursive: true, force: true });
  await fs.rm(pkgDir, { recursive: true, force: true });
});

describe('resolveSkillsHome', () => {
  it('尊重显式 override', () => {
    expect(resolveSkillsHome('/custom')).toBe('/custom');
  });

  it('读 SKILLET_SKILLS_HOME 环境变量', () => {
    const old = process.env.SKILLET_SKILLS_HOME;
    process.env.SKILLET_SKILLS_HOME = '/from-env';
    try {
      expect(resolveSkillsHome()).toBe('/from-env');
    } finally {
      if (old === undefined) Reflect.deleteProperty(process.env, 'SKILLET_SKILLS_HOME');
      else process.env.SKILLET_SKILLS_HOME = old;
    }
  });

  it('默认是 ~/.agents', () => {
    const old = process.env.SKILLET_SKILLS_HOME;
    Reflect.deleteProperty(process.env, 'SKILLET_SKILLS_HOME');
    try {
      expect(resolveSkillsHome()).toBe(path.join(os.homedir(), '.agents'));
    } finally {
      if (old !== undefined) process.env.SKILLET_SKILLS_HOME = old;
    }
  });
});

describe('resolveSkillName', () => {
  it('优先用 pkg.skillet.name', () => {
    expect(resolveSkillName({ name: '@me/foo', skillet: { name: 'short' } })).toBe('short');
  });

  it('回退到 pkg.name 去 scope', () => {
    expect(resolveSkillName({ name: '@me/pr-review' })).toBe('pr-review');
  });

  it('非 scoped 直接返回', () => {
    expect(resolveSkillName({ name: 'pr-review' })).toBe('pr-review');
  });

  it('无名字返回 null', () => {
    expect(resolveSkillName({})).toBe(null);
  });
});

describe('install', () => {
  it('skillsHome 不存在时自动创建 + 创建软链', async () => {
    await writePkg(pkgDir, { name: '@me/pr-review' });
    const fresh = path.join(skillsHome, 'nested', 'under');

    const r = await install({ packageDir: pkgDir, skillsHome: fresh, logger: silentLogger });

    expect(r.name).toBe('pr-review');
    expect(r.linked).toBe(path.join(fresh, 'skills', 'pr-review'));

    const stat = await fs.lstat(r.linked);
    expect(stat.isSymbolicLink()).toBe(true);

    const realTarget = await fs.readlink(r.linked);
    expect(path.resolve(path.dirname(r.linked), realTarget)).toBe(pkgDir);
  });

  it('幂等：已存在同名软链会被替换', async () => {
    await writePkg(pkgDir, { name: 'pr-review' });

    const r1 = await install({ packageDir: pkgDir, skillsHome, logger: silentLogger });
    expect((await fs.lstat(r1.linked)).isSymbolicLink()).toBe(true);

    // 第二次指向新目录
    const newPkgDir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillet-pkg2-'));
    try {
      await writePkg(newPkgDir, { name: 'pr-review' });
      const r2 = await install({
        packageDir: newPkgDir,
        skillsHome,
        logger: silentLogger,
      });
      expect(r2.linked).toBe(r1.linked);
      const realTarget = await fs.readlink(r2.linked);
      expect(path.resolve(path.dirname(r2.linked), realTarget)).toBe(newPkgDir);
    } finally {
      await fs.rm(newPkgDir, { recursive: true, force: true });
    }
  });

  it('幂等：已存在同名真实目录也会被覆盖', async () => {
    const realDir = path.join(skillsHome, 'skills', 'pr-review');
    await fs.mkdir(realDir, { recursive: true });
    await fs.writeFile(path.join(realDir, 'stale.txt'), 'old');

    await writePkg(pkgDir, { name: 'pr-review' });
    const r = await install({ packageDir: pkgDir, skillsHome, logger: silentLogger });

    const stat = await fs.lstat(r.linked);
    expect(stat.isSymbolicLink()).toBe(true);
  });

  it('没有 name 字段时抛错', async () => {
    await writePkg(pkgDir, {});
    await expect(install({ packageDir: pkgDir, skillsHome, logger: silentLogger })).rejects.toThrow(
      /cannot resolve skill name/,
    );
  });

  it('使用 skillet.name 而不是 pkg.name', async () => {
    await writePkg(pkgDir, {
      name: '@scope/whatever',
      skillet: { name: 'actual-skill-name' },
    });
    const r = await install({ packageDir: pkgDir, skillsHome, logger: silentLogger });
    expect(r.name).toBe('actual-skill-name');
    expect(r.linked.endsWith('actual-skill-name')).toBe(true);
  });
});
