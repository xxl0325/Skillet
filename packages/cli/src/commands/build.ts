import path from 'node:path';
import { type PackageMeta, compileSource } from '@skillet/compiler';
import { SkillValidationError } from '@skillet/core';
import type { Command } from 'commander';
import pc from 'picocolors';
import { readJsonIfExists, writeFiles } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

export interface BuildOptions {
  entry?: string;
  out?: string;
  cwd?: string;
}

export function registerBuild(program: Command): void {
  program
    .command('build')
    .description('Compile skillet.ts into a Claude Skill package directory')
    .option('--entry <path>', 'entry source file', './skillet.ts')
    .option('--out <dir>', 'output directory', './dist')
    .action(async (opts: BuildOptions) => {
      const exitCode = await runBuild(opts);
      if (exitCode !== 0) process.exit(exitCode);
    });
}

export async function runBuild(opts: BuildOptions = {}): Promise<number> {
  const projectRoot = path.resolve(opts.cwd ?? process.cwd());
  const entry = opts.entry ?? './skillet.ts';
  const outDir = path.resolve(projectRoot, opts.out ?? './dist');
  const start = Date.now();

  logger.info(`entry: ${pc.dim(path.relative(projectRoot, path.resolve(projectRoot, entry)))}`);
  logger.info(`out:   ${pc.dim(path.relative(projectRoot, outDir) || './dist')}`);

  const pkgMeta = await loadPkgMeta(projectRoot);

  try {
    const result = await compileSource({
      entry,
      outDir,
      projectRoot,
      pkgMeta,
    });
    logger.success(`parsed ${path.basename(entry)}`);
    logger.success(
      `validated IR (name=${pc.bold(result.ir.name)}, steps=${result.ir.steps.length})`,
    );

    await writeFiles(outDir, result.files);
    for (const f of result.files) {
      logger.success(`wrote ${pc.dim('dist/')}${f.path}`);
    }

    const elapsed = Date.now() - start;
    logger.done(`built in ${elapsed}ms`);
    return 0;
  } catch (err) {
    if (err instanceof SkillValidationError) {
      logger.error(err.message);
      return 1;
    }
    logger.error(`unexpected error: ${(err as Error).message}`);
    return 2;
  }
}

async function loadPkgMeta(projectRoot: string): Promise<PackageMeta> {
  const pkg = await readJsonIfExists<Record<string, unknown>>(
    path.join(projectRoot, 'package.json'),
  );
  if (!pkg) return {};
  return {
    name: typeof pkg.name === 'string' ? pkg.name : undefined,
    version: typeof pkg.version === 'string' ? pkg.version : undefined,
    description: typeof pkg.description === 'string' ? pkg.description : undefined,
    author: typeof pkg.author === 'string' ? pkg.author : undefined,
    license: typeof pkg.license === 'string' ? pkg.license : undefined,
    homepage: typeof pkg.homepage === 'string' ? pkg.homepage : undefined,
    repository: pkg.repository as PackageMeta['repository'],
    keywords: Array.isArray(pkg.keywords) ? (pkg.keywords as string[]) : undefined,
  };
}
