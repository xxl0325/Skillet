import { defineSkill } from '@skillet/core';

const NAME = 'pr-review';
const VERSION = '0.1.0';
const TRIGGERS = ['code review'];

export default defineSkill({
  name: NAME,
  version: VERSION,
  description: '审查 git diff，输出评审意见',
  triggers: TRIGGERS,
  steps: [
    {
      id: 'diff',
      kind: 'shell',
      description: '取 diff',
      command: 'git diff',
    },
  ],
});
