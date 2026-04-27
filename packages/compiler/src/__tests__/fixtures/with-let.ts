import { defineSkill } from '@skillet/core';

let NAME = 'pr-review';
NAME = 'something-else';

export default defineSkill({
  name: NAME,
  version: '0.1.0',
  description: '审查 git diff，输出评审意见',
  triggers: ['code review'],
  steps: [
    {
      id: 'diff',
      kind: 'shell',
      description: '取 diff',
      command: 'git diff',
    },
  ],
});
