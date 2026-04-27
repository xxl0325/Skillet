import path from 'node:path';
import { install } from '@skillet/install-script';
import type { Command } from 'commander';
import { logger } from '../utils/logger.js';

export interface LinkOptions {
  dir?: string;
  cwd?: string;
  skillsHome?: string;
}

export function registerLink(program: Command): void {
  program
    .command('link')
    .description('Symlink the built skill into ~/.agents/skills (postinstall fallback)')
    .option('--dir <path>', 'directory containing the built skill', './dist')
    .option('--skills-home <path>', 'override SKILLET_SKILLS_HOME')
    .action(async (opts: LinkOptions) => {
      const code = await runLink(opts);
      if (code !== 0) process.exit(code);
    });
}

export async function runLink(opts: LinkOptions): Promise<number> {
  const packageDir = path.resolve(opts.cwd ?? process.cwd(), opts.dir ?? './dist');

  try {
    const result = await install({
      packageDir,
      skillsHome: opts.skillsHome,
      logger: { log: logger.success, warn: logger.warn, error: logger.error },
    });
    logger.done(`linked ${result.name} -> ${result.linked}`);
    return 0;
  } catch (err) {
    logger.error(`link failed: ${(err as Error).message}`);
    return 1;
  }
}
