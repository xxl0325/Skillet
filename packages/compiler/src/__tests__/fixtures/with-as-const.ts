import { defineSkill } from '@skillet/core';

const NAME = 'pr-review' as const;
const DESCRIPTION = '审查 git diff，输出评审意见' satisfies string;

export default defineSkill({
  name: NAME,
  version: '0.1.0',
  description: DESCRIPTION,
  triggers: ['code review'] as const satisfies readonly string[],
  steps: [
    {
      id: 'diff',
      kind: 'shell' as const,
      description: '取 diff',
      command: 'git diff',
    },
  ],
});
