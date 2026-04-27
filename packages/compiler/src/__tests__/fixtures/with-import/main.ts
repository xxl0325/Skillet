import { defineSkill } from '@skillet/core';
import { FORMAT_PROMPT, REVIEW_PROMPT } from './prompts.js';

export default defineSkill({
  name: 'pr-review',
  version: '0.1.0',
  description: '审查 git diff，输出评审意见',
  triggers: ['code review'],
  steps: [
    {
      id: 'review',
      kind: 'prompt',
      description: '生成评审意见',
      promptFile: REVIEW_PROMPT,
    },
    {
      id: 'format',
      kind: 'prompt',
      description: '格式化输出',
      promptFile: FORMAT_PROMPT,
    },
  ],
});
