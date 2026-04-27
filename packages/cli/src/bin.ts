import { Command } from 'commander';
import { registerBuild } from './commands/build.js';
import { registerLink } from './commands/link.js';
import { registerPublish } from './commands/publish.js';
import { registerStats } from './commands/stats.js';

const program = new Command();

program
  .name('skillet')
  .description('Skillet CLI — author Claude Skills in TypeScript')
  .version('0.1.0');

registerBuild(program);
registerPublish(program);
registerStats(program);
registerLink(program);

program.parseAsync(process.argv).catch((err) => {
  console.error(err);
  process.exit(2);
});
