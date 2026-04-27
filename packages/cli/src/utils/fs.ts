import fs from 'node:fs/promises';
import path from 'node:path';
import type { CompiledFile } from '@skillet/compiler';

export async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

export async function writeFiles(outDir: string, files: CompiledFile[]): Promise<string[]> {
  await ensureDir(outDir);
  const written: string[] = [];
  for (const file of files) {
    const abs = path.resolve(outDir, file.path);
    await ensureDir(path.dirname(abs));
    await atomicWrite(abs, file.contents);
    written.push(abs);
  }
  return written;
}

async function atomicWrite(absPath: string, contents: string | Buffer): Promise<void> {
  const tmp = `${absPath}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tmp, contents);
  await fs.rename(tmp, absPath);
}

export async function readJsonIfExists<T = unknown>(filePath: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}
