import fs from 'node:fs';
import path from 'node:path';
import type { SkillIR } from '@skillet/core';
import type { CompiledFile } from '../compile.js';
import { INSTALL_SCRIPT_CONTENTS } from './installScript.js';
import { type PackageMeta, renderPackageJson } from './packageJson.js';
import { renderSkillMd } from './skillMd.js';

export interface RenderOptions {
  projectRoot: string;
  pkgMeta?: PackageMeta;
  readFile?: (absPath: string) => string | Buffer;
}

export function renderSkill(ir: SkillIR, opts: RenderOptions): CompiledFile[] {
  const { projectRoot, pkgMeta = {} } = opts;
  const readFile = opts.readFile ?? defaultReadFile;

  const files: CompiledFile[] = [
    { path: 'SKILL.md', contents: renderSkillMd(ir) },
    { path: 'package.json', contents: renderPackageJson(ir, pkgMeta) },
    { path: 'skill.ir.json', contents: `${JSON.stringify(ir, null, 2)}\n` },
    { path: 'scripts/install.js', contents: INSTALL_SCRIPT_CONTENTS },
  ];

  for (const rel of ir.files) {
    const abs = path.isAbsolute(rel) ? rel : path.resolve(projectRoot, rel);
    const contents = readFile(abs);
    files.push({
      path: toPosixRelative(projectRoot, abs, rel),
      contents,
    });
  }

  return files;
}

export { renderSkillMd } from './skillMd.js';
export { renderPackageJson, type PackageMeta } from './packageJson.js';
export { INSTALL_SCRIPT_CONTENTS } from './installScript.js';

function defaultReadFile(absPath: string): string | Buffer {
  return fs.readFileSync(absPath);
}

function toPosixRelative(projectRoot: string, abs: string, originalRel: string): string {
  const rel = path.relative(projectRoot, abs);
  const normalized = rel.split(path.sep).join('/');
  if (normalized.startsWith('../')) {
    // Outside project root: keep the author's original relative spec.
    return originalRel.replace(/^\.\//, '');
  }
  return normalized;
}
