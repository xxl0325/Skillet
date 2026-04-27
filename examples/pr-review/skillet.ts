import { defineSkill } from '@skillet/core';

const REVIEW_PROMPT = './prompts/review.md';
const FORMAT_PROMPT = './prompts/format.md';

export default defineSkill({
  name: 'pr-review',
  version: '0.1.0',
  description: '审查 git diff，条列式输出评审意见（bug、风格、测试、性能）',
  triggers: ['code review', 'pr review', '帮我 review', '审一下代码'],
  allowedTools: ['Bash', 'Read'],
  steps: [
    {
      id: 'diff',
      kind: 'shell',
      description: '取当前分支相对 main 的 diff',
      command: 'git diff main...HEAD',
      output: 'DIFF',
    },
    {
      id: 'review',
      kind: 'prompt',
      description: '基于 diff 生成评审意见',
      promptFile: REVIEW_PROMPT,
      inputs: { DIFF: 'diff.output' },
      output: 'REVIEW',
    },
    {
      id: 'format',
      kind: 'prompt',
      description: '把评审意见整理成 Markdown 清单',
      promptFile: FORMAT_PROMPT,
      inputs: { REVIEW: 'review.output' },
    },
  ],
  files: ['./prompts/review.md', './prompts/format.md'],
});
