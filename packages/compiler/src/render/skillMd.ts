import type { SkillIR, Step } from '@skillet/core';

export function renderSkillMd(ir: SkillIR): string {
  const frontmatter = renderFrontmatter(ir);
  const title = titleCase(ir.name);
  const triggerList = ir.triggers.map((t) => `"${t}"`).join('、');
  const header = `# ${title}\n\n当用户说 ${triggerList} 时激活。`;
  const stepsMd = ir.steps.map((step, i) => renderStep(step, i + 1)).join('\n\n');
  return `${frontmatter}\n\n${header}\n\n## 步骤\n\n${stepsMd}\n`;
}

function renderFrontmatter(ir: SkillIR): string {
  const lines = ['---', `name: ${ir.name}`, `description: ${escapeYaml(ir.description)}`];
  if (ir.allowedTools.length > 0) {
    lines.push(`allowed-tools: ${ir.allowedTools.join(', ')}`);
  }
  lines.push('---');
  return lines.join('\n');
}

function renderStep(step: Step, index: number): string {
  const head = `### ${index}. ${step.description} (${step.kind})`;
  const body = renderStepBody(step);
  return `${head}\n\n${body}`;
}

function renderStepBody(step: Step): string {
  switch (step.kind) {
    case 'shell':
      return [
        `运行以下命令（步骤 id: \`${step.id}\`）：`,
        '',
        '```bash',
        step.command ?? '',
        '```',
        renderIO(step),
      ]
        .filter(Boolean)
        .join('\n');
    case 'prompt':
      return [
        `按 \`${step.promptFile ?? ''}\` 中的提示词执行（步骤 id: \`${step.id}\`）。`,
        renderIO(step),
      ]
        .filter(Boolean)
        .join('\n');
    case 'tool':
      return [`调用工具 \`${step.toolName ?? ''}\`（步骤 id: \`${step.id}\`）。`, renderIO(step)]
        .filter(Boolean)
        .join('\n');
  }
}

function renderIO(step: Step): string {
  const parts: string[] = [];
  if (step.inputs && Object.keys(step.inputs).length > 0) {
    const lines = Object.entries(step.inputs).map(([k, v]) => `  - \`${k}\`: ${v}`);
    parts.push('\n输入：', ...lines);
  }
  if (step.output) {
    parts.push('', `输出绑定到 \`${step.output}\`。`);
  }
  return parts.join('\n');
}

function titleCase(name: string): string {
  return name
    .split('-')
    .map((part) => (part.length === 0 ? '' : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
}

function escapeYaml(value: string): string {
  if (/[:#\n"']/.test(value)) {
    return `"${value.replace(/"/g, '\\"')}"`;
  }
  return value;
}
