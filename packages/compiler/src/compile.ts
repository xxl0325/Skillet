import path from 'node:path';
import { type SkillIR, fromJSON } from '@skillet/core';
import { extractDefineSkillArg } from './parse.js';
import { type PackageMeta, renderSkill } from './render/index.js';

export interface CompileOptions {
  entry: string;
  outDir: string;
  projectRoot: string;
  tsConfigPath?: string;
  pkgMeta?: PackageMeta;
}

export interface CompiledFile {
  path: string;
  contents: string | Buffer;
}

export interface CompileResult {
  ir: SkillIR;
  files: CompiledFile[];
}

export async function compileSource(opts: CompileOptions): Promise<CompileResult> {
  const entryPath = path.isAbsolute(opts.entry)
    ? opts.entry
    : path.resolve(opts.projectRoot, opts.entry);

  const raw = extractDefineSkillArg({ entryPath, tsConfigPath: opts.tsConfigPath });
  const ir = fromJSON(raw);

  const files = renderSkill(ir, {
    projectRoot: opts.projectRoot,
    pkgMeta: opts.pkgMeta,
  });

  return { ir, files };
}
