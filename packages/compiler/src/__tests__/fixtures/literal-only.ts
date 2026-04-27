import { defineSkill } from '@skillet/core';

export default defineSkill({
  name: 'pr-review',
  version: '0.1.0',
  description: '审查 git diff，输出评审意见',
  triggers: ['code review', '帮我 review'],
  allowedTools: ['Bash', 'Read'],
  steps: [
    {
      id: 'diff',
      kind: 'shell',
      description: '取 diff',
      command: 'git diff',
      output: 'DIFF',
    },
    {
      id: 'review',
      kind: 'prompt',
      description: '生成评审意见',
      promptFile: './prompts/review.md',
    },
  ],
  files: ['./prompts/review.md'],
});
