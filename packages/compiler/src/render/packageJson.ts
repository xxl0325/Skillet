import type { SkillIR } from '@skillet/core';

export interface PackageMeta {
  name?: string;
  version?: string;
  description?: string;
  author?: string;
  license?: string;
  repository?: string | { type: string; url: string };
  homepage?: string;
  keywords?: string[];
  installScriptVersion?: string;
}

export function renderPackageJson(ir: SkillIR, meta: PackageMeta = {}): string {
  const pkg: Record<string, unknown> = {
    name: meta.name ?? `skillet-${ir.name}`,
    type: 'module',
    version: meta.version ?? ir.version,
    description: meta.description ?? ir.description,
    keywords: unique([...(meta.keywords ?? []), 'skillet', 'claude-skill', 'ai-skill']),
    files: ['SKILL.md', 'skill.ir.json', 'scripts', 'prompts'],
    scripts: {
      postinstall: 'node scripts/install.js',
    },
    skillet: {
      name: ir.name,
      version: ir.version,
      schemaVersion: ir.schemaVersion,
    },
    dependencies: {
      '@skillet/install-script': meta.installScriptVersion ?? '^0.1.0',
    },
    publishConfig: {
      access: 'public',
    },
  };

  if (meta.author) pkg.author = meta.author;
  if (meta.license) pkg.license = meta.license;
  if (meta.repository) pkg.repository = meta.repository;
  if (meta.homepage) pkg.homepage = meta.homepage;

  return `${JSON.stringify(pkg, null, 2)}\n`;
}

function unique<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}
