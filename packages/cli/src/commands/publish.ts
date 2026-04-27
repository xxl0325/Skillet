import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Command } from 'commander';
import { logger } from '../utils/logger.js';

export interface PublishOptions {
  dir?: string;
  dryRun?: boolean;
  cwd?: string;
}

export interface PublishCommand {
  cmd: string;
  args: string[];
  cwd: string;
}

export function registerPublish(program: Command): void {
  program
    .command('publish')
    .description('Publish the built skill package to npm (wraps `npm publish`)')
    .option('--dir <path>', 'directory containing the built skill', './dist')
    .option('--dry-run', 'pass --dry-run to npm publish', false)
    .action(async (opts: PublishOptions) => {
      const code = await runPublish(opts);
      if (code !== 0) process.exit(code);
    });
}

export function buildPublishCommand(opts: PublishOptions): PublishCommand {
  const cwd = path.resolve(opts.cwd ?? process.cwd(), opts.dir ?? './dist');
  const args = ['publish'];
  if (opts.dryRun) args.push('--dry-run');
  return { cmd: 'npm', args, cwd };
}

export async function runPublish(opts: PublishOptions): Promise<number> {
  const { cmd, args, cwd } = buildPublishCommand(opts);

  try {
    await fs.access(path.join(cwd, 'package.json'));
  } catch {
    logger.error(`no package.json in ${cwd} — did you run \`skillet build\` first?`);
    return 2;
  }

  logger.info(`${cmd} ${args.join(' ')} (cwd: ${cwd})`);
  return await new Promise<number>((resolve) => {
    const child = spawn(cmd, args, { cwd, stdio: 'inherit' });
    child.on('close', (code) => resolve(code ?? 0));
    child.on('error', (err) => {
      logger.error(`failed to spawn npm: ${err.message}`);
      resolve(2);
    });
  });
}
