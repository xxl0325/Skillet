import { type Command, Option } from 'commander';
import pc from 'picocolors';
import { logger } from '../utils/logger.js';

export interface StatsOptions {
  range?: 'last-week' | 'last-month';
}

export interface StatsDeps {
  fetch: typeof globalThis.fetch;
  write: (msg: string) => void;
}

interface NpmDownloadPoint {
  downloads: number;
  day: string;
}

interface NpmDownloadsResponse {
  start: string;
  end: string;
  package: string;
  downloads: NpmDownloadPoint[];
}

const defaultDeps: StatsDeps = {
  fetch: globalThis.fetch,
  write: (msg) => console.log(msg),
};

export function registerStats(program: Command): void {
  program
    .command('stats <package>')
    .description('Show npm download stats for a package')
    .addOption(
      new Option('--range <range>', 'last-week | last-month')
        .choices(['last-week', 'last-month'])
        .default('last-week'),
    )
    .action(async (pkgName: string, opts: StatsOptions) => {
      const code = await runStats(pkgName, opts);
      if (code !== 0) process.exit(code);
    });
}

export async function runStats(
  pkgName: string,
  opts: StatsOptions = {},
  deps: StatsDeps = defaultDeps,
): Promise<number> {
  const range = opts.range ?? 'last-week';
  const url = `https://api.npmjs.org/downloads/range/${range}/${encodeURIComponent(pkgName)}`;

  try {
    const resp = await deps.fetch(url);
    if (!resp.ok) {
      logger.error(`npm API ${resp.status} for ${pkgName}`);
      return 1;
    }
    const data = (await resp.json()) as NpmDownloadsResponse;
    deps.write(formatStats(data));
    return 0;
  } catch (err) {
    logger.error(`network failure: ${(err as Error).message}`);
    return 1;
  }
}

export function formatStats(data: NpmDownloadsResponse): string {
  const header = `${pc.bold(pc.magenta('📦'))} ${pc.bold(data.package)}\n`;
  const colWidth = 12;

  const rows = data.downloads.map((p) => {
    const count = String(p.downloads).padStart(6, ' ');
    return `  ${p.day.padEnd(colWidth)}${count}`;
  });

  const total = data.downloads.reduce((acc, p) => acc + p.downloads, 0);
  const label = data.downloads.length === 7 ? '7 天' : `${data.downloads.length} 天`;
  const footer = `\n  ${pc.dim(`合计（${label}）：`)}${pc.bold(String(total))}`;

  return [
    header,
    `  ${pc.dim('日期'.padEnd(colWidth))}${pc.dim('下载量'.padStart(6, ' '))}`,
    ...rows,
    footer,
  ].join('\n');
}
