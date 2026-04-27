import { install } from './install.js';

async function main(): Promise<void> {
  // npm/pnpm lifecycle scripts run with cwd = the package root being installed.
  // INIT_CWD points at the *invoking* project (often wrong for reading this package's package.json).
  const packageDir = process.cwd();
  try {
    await install({ packageDir });
  } catch (err) {
    // Never fail npm install: swallow errors and warn loudly.
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[skillet] postinstall skipped: ${msg}`);
  }
}

void main();
