import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export interface InstallOptions {
  packageDir: string;
  skillsHome?: string;
  now?: () => number;
  logger?: Pick<Console, 'log' | 'warn' | 'error'>;
}

export interface InstallResult {
  linked: string;
  name: string;
  skillsDir: string;
}

export async function install(opts: InstallOptions): Promise<InstallResult> {
  const logger = opts.logger ?? console;
  const skillsHome = resolveSkillsHome(opts.skillsHome);
  const skillsDir = path.join(skillsHome, 'skills');
  await fs.mkdir(skillsDir, { recursive: true });

  const pkgRaw = await fs.readFile(path.join(opts.packageDir, 'package.json'), 'utf8');
  const pkg = JSON.parse(pkgRaw) as {
    name?: string;
    skillet?: { name?: string };
  };

  const name = resolveSkillName(pkg);
  if (!name) {
    throw new Error(
      `cannot resolve skill name from ${opts.packageDir}/package.json (need "skillet.name" or valid "name")`,
    );
  }

  const target = path.join(skillsDir, name);

  let replaced = false;
  try {
    await fs.lstat(target);
    replaced = true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }
  if (replaced) {
    await fs.rm(target, { recursive: true, force: true });
    logger.warn(`[skillet] replacing existing ${target}`);
  }

  if (process.platform === 'win32') {
    await fs.symlink(opts.packageDir, target, 'junction');
  } else {
    await fs.symlink(opts.packageDir, target);
  }

  logger.log(`[skillet] linked ${name} -> ${target}`);
  return { linked: target, name, skillsDir };
}

export function resolveSkillsHome(override?: string): string {
  if (override) return override;
  const fromEnv = process.env.SKILLET_SKILLS_HOME;
  if (fromEnv != null && fromEnv !== '') return fromEnv;
  return path.join(os.homedir(), '.agents');
}

export function resolveSkillName(pkg: {
  name?: string;
  skillet?: { name?: string };
}): string | null {
  if (pkg.skillet?.name) return pkg.skillet.name;
  if (!pkg.name) return null;
  const parts = pkg.name.split('/');
  const last = parts[parts.length - 1];
  return last ?? null;
}
