# Skillet MVP · 实现 Plan（到文件/函数级别）

> 本文档是 [`skillet-mvp.md`](./skillet-mvp.md) 的**实现切片**。
> spec 回答"做什么"，plan 回答"每一天具体写哪些文件、哪些函数、跑什么命令验收"。

---

## 目录

- [0. 阅读方式](#0-阅读方式)
- [1. 任务依赖图（10 天全景）](#1-任务依赖图10-天全景)
- [2. 包职责与接口契约](#2-包职责与接口契约)
- [3. 核心类型与 IR 定义](#3-核心类型与-ir-定义)
- [4. Day 1 · 骨架与工具链](#4-day-1--骨架与工具链)
- [5. Day 2 · @skillet/core](#5-day-2--skilletcore)
- [6. Day 3 · Compiler · TS → IR](#6-day-3--compiler--ts--ir)
- [7. Day 4 · Compiler · IR → Skill](#7-day-4--compiler--ir--skill)
- [8. Day 5 · CLI · build 命令](#8-day-5--cli--build-命令)
- [9. Day 6 · install-script · postinstall](#9-day-6--install-script--postinstall)
- [10. Day 7 · CLI · publish / stats / link](#10-day-7--cli--publish--stats--link)
- [11. Day 8 · pr-review 示例打磨](#11-day-8--pr-review-示例打磨)
- [12. Day 9 · 端到端联调 + 10 Case](#12-day-9--端到端联调--10-case)
- [13. Day 10 · Demo / README / 发布](#13-day-10--demo--readme--发布)
- [14. 测试策略](#14-测试策略)
- [15. 风险与变更控制](#15-风险与变更控制)
- [16. 未决问题](#16-未决问题)

---

## 0. 阅读方式

- 每一天（Day N）都有固定 3 个子节：**目标 / 交付 / 验收命令**
- "交付"精确到**文件路径 + 导出的函数签名 + 关键行为**
- "验收命令"是一行能跑的命令，跑完绿了 = 这一天通过
- **任何一天 fail，第二天不开工**，先修昨天

---

## 1. 任务依赖图（10 天全景）

```mermaid
graph LR
    D1["Day 1<br/>Monorepo 骨架"] --> D2["Day 2<br/>@skillet/core"]
    D2 --> D3["Day 3<br/>TS→IR"]
    D3 --> D4["Day 4<br/>IR→Skill"]
    D4 --> D5["Day 5<br/>CLI build"]
    D2 --> D6["Day 6<br/>postinstall"]
    D5 --> D7["Day 7<br/>CLI publish/stats"]
    D6 --> D7
    D5 --> D8["Day 8<br/>pr-review 打磨"]
    D7 --> D9["Day 9<br/>E2E + 10 case"]
    D8 --> D9
    D9 --> D10["Day 10<br/>Demo 发布"]

    style D1 fill:#1e3a8a,stroke:#60a5fa,color:#fff
    style D5 fill:#713f12,stroke:#facc15,color:#fff
    style D9 fill:#7c2d12,stroke:#fb923c,color:#fff
    style D10 fill:#065f46,stroke:#34d399,color:#fff
```

**并行机会**：Day 6（postinstall 脚本）可以跟 Day 3-5 并行（依赖只到 Day 2）。如果一个人开发就串行做，节省切换成本；如果两人就 Day 6 并行。

---

## 2. 包职责与接口契约

4 个包，每个包只有一个理由存在：

| 包 | 目录 | 唯一职责 | 对外暴露 |
|---|---|---|---|
| `@skillet/core` | `packages/core` | **定义** Skill 的 schema、类型、`defineSkill()` | `defineSkill`、类型、`SkillIRSchema`（zod） |
| `@skillet/compiler` | `packages/compiler` | **转换**：TS → IR，IR → Skill 目录 | `compileSource()`、`renderSkill()` |
| `@skillet/cli` | `packages/cli` | **命令行入口**：build / publish / stats / link | bin: `skillet` |
| `@skillet/install-script` | `packages/install-script` | **postinstall** 脚本：把包软链到 Claude Code | bin: `skillet-install` |

### 2.1 跨包依赖方向（严格单向）

```mermaid
graph TB
    CLI["@skillet/cli"] --> COMPILER["@skillet/compiler"]
    COMPILER --> CORE["@skillet/core"]
    IS["@skillet/install-script"] --> CORE

    style CORE fill:#065f46,stroke:#34d399,color:#fff
    style COMPILER fill:#1e3a8a,stroke:#60a5fa,color:#fff
    style CLI fill:#713f12,stroke:#facc15,color:#fff
    style IS fill:#7c2d12,stroke:#fb923c,color:#fff
```

**禁止**反向依赖（比如 core 依赖 compiler）。**禁止** core ↔ install-script 以外的跨层跳跃。

---

## 3. 核心类型与 IR 定义

这是整个项目的"宪法"。后面所有代码围绕这些类型展开。

### 3.1 `@skillet/core` 导出的 Schema（zod）

```typescript
// packages/core/src/schema.ts
import { z } from 'zod';

export const StepKindSchema = z.enum(['shell', 'prompt', 'tool']);

export const StepSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  kind: StepKindSchema,
  description: z.string(),

  command: z.string().optional(),
  promptFile: z.string().optional(),
  toolName: z.string().optional(),

  inputs: z.record(z.string()).optional(),
  output: z.string().optional(),
});

export const SkillIRSchema = z.object({
  schemaVersion: z.literal(0).default(0),
  name: z.string().regex(/^[a-z][a-z0-9-]*$/),
  version: z.string().regex(/^\d+\.\d+\.\d+/),
  description: z.string().min(10),
  triggers: z.array(z.string()).min(1),
  allowedTools: z.array(z.string()).default([]),
  steps: z.array(StepSchema).min(1),
  files: z.array(z.string()).default([]),
});

export type Step = z.infer<typeof StepSchema>;
export type SkillIR = z.infer<typeof SkillIRSchema>;
```

### 3.2 `defineSkill` 签名

```typescript
// packages/core/src/define.ts
import { SkillIRSchema, type SkillIR } from './schema';

export function defineSkill(input: SkillIR): SkillIR {
  return SkillIRSchema.parse(input);
}

export function fromJSON(json: unknown): SkillIR {
  return SkillIRSchema.parse(json);
}
```

**关键约束**：`defineSkill` 不接受函数、不接受闭包、不接受异步——纯 POJO 进，纯 POJO 出。这是为 D 保留的钉子。

### 3.3 编译器接口

```typescript
// packages/compiler/src/index.ts
import type { SkillIR } from '@skillet/core';

export interface CompileOptions {
  entry: string;        // 例如 ./skillet.ts
  outDir: string;       // 例如 ./dist
  projectRoot: string;
}

export interface CompileResult {
  ir: SkillIR;
  files: Array<{ path: string; contents: string | Buffer }>;
}

export async function compileSource(opts: CompileOptions): Promise<CompileResult>;
export function renderSkill(ir: SkillIR, projectRoot: string): CompileResult['files'];
```

### 3.4 CLI 命令契约

| 命令 | 入参 | 行为 | 退出码 |
|---|---|---|---|
| `skillet build [--entry <path>] [--out <dir>]` | 默认 `./skillet.ts` → `./dist` | 编译、校验、写盘 | 0 成功 / 1 校验失败 / 2 IO 失败 |
| `skillet publish [--dry-run]` | 当前目录的 `dist/` | 调 `npm publish dist/` | 透传 npm 退出码 |
| `skillet stats <pkg>` | npm 包名 | 打印最近 7/30 天下载量 | 0 成功 / 1 网络失败 |
| `skillet link` | 当前 `dist/` | 手动创建到 `~/.agents/skills/` 的软链（postinstall 被禁时的 fallback） | 0 成功 / 1 失败 |

---

## 4. Day 1 · 骨架与工具链

### 4.1 目标

`pnpm install && pnpm build && pnpm test` 三连击全绿。**零业务代码**，只搭台。

### 4.2 交付

| 路径 | 内容要点 |
|---|---|
| `package.json` | `"private": true`、`"packageManager": "pnpm@9.x"`、`"scripts"`: `build` / `test` / `lint` / `ci`（各自委托到子包） |
| `pnpm-workspace.yaml` | `packages: ["packages/*", "examples/*"]` |
| `tsconfig.base.json` | `strict`、`target: ES2022`、`moduleResolution: NodeNext`、`esModuleInterop` |
| `biome.json` | `"formatter.indentStyle": "space"`、`"linter.rules.recommended": true` |
| `.changeset/config.json` | `"baseBranch": "main"`、`"access": "public"` |
| `.github/workflows/ci.yml` | jobs: `install` → `lint` → `test` → `build`，node 20，缓存 pnpm |
| `packages/core/package.json` | 空包，仅元数据 |
| `packages/compiler/package.json` | 空包，依赖 `@skillet/core: workspace:*` |
| `packages/cli/package.json` | 空包，依赖 `@skillet/compiler: workspace:*`，`bin: { skillet: "./dist/bin.js" }` |
| `packages/install-script/package.json` | 空包，依赖 `@skillet/core: workspace:*` |
| `README.md` | 只有一行："Skills you can carry. WIP." |

### 4.3 验收命令

```bash
pnpm install
pnpm -r run build      # 所有包 tsup 空构建能过
pnpm -r run test       # 所有包 vitest 空套件能过
pnpm biome check .     # lint 全绿
```

**退出标准**：4 条命令全部 exit 0。

---

## 5. Day 2 · @skillet/core

### 5.1 目标

`defineSkill({...})` 能用、能校验、类型能推导。这是整个项目的地基。

### 5.2 交付

| 路径 | 导出 | 行为 |
|---|---|---|
| `packages/core/src/schema.ts` | `StepSchema`、`SkillIRSchema`、`StepKind` 等 | 第 3.1 节定义 |
| `packages/core/src/define.ts` | `defineSkill(input): SkillIR`、`fromJSON(json): SkillIR` | 第 3.2 节定义 |
| `packages/core/src/errors.ts` | `class SkillValidationError extends Error` | 包装 zod 错误，附上字段路径 |
| `packages/core/src/index.ts` | 统一 re-export | — |
| `packages/core/tsup.config.ts` | ESM + dts | — |
| `packages/core/src/__tests__/define.test.ts` | 见下 | — |

### 5.3 最少测试（vitest）

```typescript
// packages/core/src/__tests__/define.test.ts
import { describe, it, expect } from 'vitest';
import { defineSkill } from '../define';
import { SkillValidationError } from '../errors';

describe('defineSkill', () => {
  const base = {
    name: 'pr-review',
    version: '0.1.0',
    description: '审查 git diff，输出评审意见',
    triggers: ['code review'],
    steps: [{ id: 'a', kind: 'shell', description: '取 diff', command: 'git diff' }],
  };

  it('接受合法输入并返回带默认值的 IR', () => {
    const ir = defineSkill(base as any);
    expect(ir.schemaVersion).toBe(0);
    expect(ir.allowedTools).toEqual([]);
  });

  it('name 不符合规则时抛 SkillValidationError', () => {
    expect(() => defineSkill({ ...base, name: 'PR-Review' } as any))
      .toThrow(SkillValidationError);
  });

  it('steps 为空时抛错', () => {
    expect(() => defineSkill({ ...base, steps: [] } as any))
      .toThrow();
  });
});
```

### 5.4 验收命令

```bash
pnpm --filter @skillet/core run test
pnpm --filter @skillet/core run build
```

两条全绿、`dist/index.d.ts` 里能看到 `SkillIR` 类型。

---

## 6. Day 3 · Compiler · TS → IR

### 6.1 目标

给一个 `skillet.ts` 文件路径，产出 JSON 格式的 `SkillIR`。**不写盘**，只返回内存对象。

### 6.2 交付

| 路径 | 导出 | 行为 |
|---|---|---|
| `packages/compiler/src/parse.ts` | `extractDefineSkillArg(entryPath): unknown` | ts-morph 加载文件，找到 `export default defineSkill({...})`，把 `{...}` 对象字面量转 plain JSON |
| `packages/compiler/src/compile.ts` | `compileSource(opts): Promise<CompileResult>` | 先 `extractDefineSkillArg`，再 `fromJSON` 校验 |
| `packages/compiler/src/__tests__/parse.test.ts` | 测试 | — |

### 6.3 `extractDefineSkillArg` 的算法（人话版）

1. `new Project({ tsConfigFilePath: ... })` 加载项目
2. `project.addSourceFileAtPath(entryPath)` 拿到 SourceFile（ts-morph 会同时加载它 `import` 的所有文件）
3. 找 `SourceFile.getExportAssignment()`（即 `export default ...`）
4. 读它的表达式，必须是 `CallExpression`，名字是 `defineSkill`
5. 取第一个参数，必须是 `ObjectLiteralExpression`
6. 递归把 ObjectLiteral → 纯 JSON，支持以下"可静态求值"的节点类型：

| 节点类型 | 是否支持 | 说明 |
|---|---|---|
| 字面量（string/number/boolean/null） | ✅ | 直接取值 |
| 数组 / 对象字面量 | ✅ | 递归求值每一项 |
| **`Identifier` 引用 `const` 常量（本文件或 import 来的）** | ✅ | 顺着符号表 resolve 到定义处，继续静态求值 |
| **模板字符串（无表达式插值）** | ✅ | 等价于普通字符串 |
| **`as const`、`satisfies` 标注** | ✅ | 剥掉类型标注后继续求值 |
| 模板字符串含 `${expr}` 表达式 | 🟡 仅支持子表达式也能静态求值 | 否则抛错 |
| 函数调用 / `new` | ❌ | 抛 `SkillValidationError` |
| `let` / `var` / 可变绑定 | ❌ | 必须 `const` |
| 计算属性键（如 `[x]: 1`） | ❌ | 抛错 |
| 异步值、Promise、闭包 | ❌ | 抛错 |

7. 求值失败时抛 `SkillValidationError("cannot statically resolve <expr> at <file:line:col>")`

### 6.4 为什么放宽到 const 引用（而不是纯字面量）

如果只允许字面量，下面这种**极其常见**的写法就会报错：

```typescript
// prompts/index.ts
export const REVIEW_PROMPT = './prompts/review.md';

// skillet.ts
import { REVIEW_PROMPT } from './prompts/index.js';
export default defineSkill({
  steps: [{ id: 'review', kind: 'prompt', promptFile: REVIEW_PROMPT, ... }],
});
```

允许 `const` 引用既保留了**可静态求值**的铁律（为 D 预留钉子 ① 不破），又让用户能正常组织代码。

**铁律**：**求值必须在编译时完成，不允许任何运行时副作用**。ts-morph 的 `Identifier.getDefinitionNodes()` 能拿到定义位置，我们就地求值；拿不到（动态值）就报错。

### 6.5 Day 3 测试 fixture 清单

| fixture | 期望结果 |
|---|---|
| `fixtures/literal-only.ts`（全字面量） | 解析成功 |
| `fixtures/with-const.ts`（本文件 const 引用） | 解析成功 |
| `fixtures/with-import.ts`（import 来的 const） | 解析成功 |
| `fixtures/with-as-const.ts`（带 `as const`） | 解析成功 |
| `fixtures/with-function-call.ts`（`foo()`） | 抛 `SkillValidationError` |
| `fixtures/with-let.ts`（用了 let） | 抛错 |
| `fixtures/missing-default-export.ts` | 抛错 |
| `fixtures/not-define-skill.ts`（call 的不是 `defineSkill`） | 抛错 |

### 6.4 验收命令

```bash
pnpm --filter @skillet/compiler run test
# 手动验证
node --loader ts-node packages/compiler/src/__tests__/manual.ts
```

再加一个 fixture：`packages/compiler/src/__tests__/fixtures/valid-skill.ts`，内容是 pr-review 的 defineSkill 调用。测试断言解析出的 IR 等于预期 JSON。

---

## 7. Day 4 · Compiler · IR → Skill

### 7.1 目标

给 `SkillIR`，产出一组文件（路径 + 内容字符串），构成完整的 Claude Skill 目录。**仍然不写盘**，只返回 `Array<File>`。

### 7.2 交付

| 路径 | 导出 | 行为 |
|---|---|---|
| `packages/compiler/src/render/skillMd.ts` | `renderSkillMd(ir): string` | 生成带 frontmatter 的 Markdown |
| `packages/compiler/src/render/packageJson.ts` | `renderPackageJson(ir, pkgMeta): string` | 生成 `package.json`，注入 postinstall |
| `packages/compiler/src/render/index.ts` | `renderSkill(ir, projectRoot): File[]` | 组合：SKILL.md + package.json + skill.ir.json + prompts/* + scripts/install.js |
| `packages/compiler/src/render/__tests__/snapshot.test.ts` | vitest 快照 | — |

### 7.3 `renderSkillMd` 模板（伪代码）

```typescript
export function renderSkillMd(ir: SkillIR): string {
  const frontmatter = [
    '---',
    `name: ${ir.name}`,
    `description: ${ir.description}`,
    ir.allowedTools.length > 0 ? `allowed-tools: ${ir.allowedTools.join(', ')}` : null,
    '---',
  ].filter(Boolean).join('\n');

  const header = `# ${titleCase(ir.name)}\n\n当用户说 ${ir.triggers.map(t => `"${t}"`).join('、')} 时激活。\n`;

  const stepsMd = ir.steps.map((step, i) => renderStep(step, i + 1)).join('\n\n');

  return `${frontmatter}\n\n${header}\n## 步骤\n\n${stepsMd}\n`;
}
```

`renderStep` 根据 `kind` 分支（shell / prompt / tool），每种输出一段规范化的 Markdown。模板固定，不花哨。

### 7.4 产物形状验证

给定第 3.1 节的示例 IR，跑 `renderSkill`，产出文件列表必须**完全等于**以下清单：

```
SKILL.md
package.json
skill.ir.json
scripts/install.js           # 从 @skillet/install-script 内嵌
prompts/review.md            # files 字段里列出的
prompts/format.md
```

**用 vitest 快照锁住**，任何产物格式变更必须过审。

### 7.5 验收命令

```bash
pnpm --filter @skillet/compiler run test
```

---

## 8. Day 5 · CLI · build 命令

### 8.1 目标

`cd examples/pr-review && skillet build` 能在 `./dist/` 里产出完整文件。

### 8.2 交付

| 路径 | 内容 |
|---|---|
| `packages/cli/src/bin.ts` | shebang + commander 初始化 + 注册所有子命令 |
| `packages/cli/src/commands/build.ts` | `export function registerBuild(program)`，调 `compileSource` 并写盘 |
| `packages/cli/src/utils/fs.ts` | `writeFiles(dir, files)`、`ensureDir(path)`、原子写入 |
| `packages/cli/src/utils/logger.ts` | `info / warn / error / success`，用 picocolors |
| `packages/cli/src/__tests__/build.e2e.test.ts` | 调用 build 命令，断言 `dist/SKILL.md` 存在且内容符合 |

### 8.3 `build` 命令的行为

```
$ skillet build
▸ entry: ./skillet.ts
▸ out:   ./dist
✓ parsed skillet.ts
✓ validated IR (name=pr-review, steps=3)
✓ wrote dist/SKILL.md
✓ wrote dist/package.json
✓ wrote dist/skill.ir.json
✓ wrote dist/prompts/review.md
✓ wrote dist/prompts/format.md
✓ wrote dist/scripts/install.js
✨ built in 312ms
```

错误时用红色打印字段路径和行号：

```
✗ skillet.ts:5:3  name "PR-Review" 不符合 /^[a-z][a-z0-9-]*$/
```

### 8.4 验收命令

```bash
pnpm --filter @skillet/cli run build
pnpm --filter @skillet/cli run test
# 手动
cd examples/pr-review && ../../packages/cli/dist/bin.js build && ls dist/
```

---

## 9. Day 6 · install-script · postinstall

### 9.1 目标

**任意 skill 包**装进 `node_modules` 后，自动在 `~/.agents/skills/<name>` 创建软链。

### 9.2 交付

| 路径 | 内容 |
|---|---|
| `packages/install-script/src/install.ts` | 主逻辑（函数纯，便于测试） |
| `packages/install-script/src/bin.ts` | 薄 shebang 入口 |
| `packages/install-script/src/__tests__/install.test.ts` | 用 `tmp` 目录模拟安装 |
| `packages/install-script/README.md` | 说明 `SKILLET_SKILLS_HOME` 环境变量 |

### 9.3 `install.ts` 核心流程

```typescript
export async function install(opts: {
  packageDir: string;        // 当前 skill 包所在目录（npm 会注入 INIT_CWD）
  skillsHome?: string;       // 默认读环境变量或 ~/.agents
}): Promise<{ linked: string }> {
  const skillsHome = opts.skillsHome ?? process.env.SKILLET_SKILLS_HOME ?? path.join(os.homedir(), '.agents');
  const skillsDir = path.join(skillsHome, 'skills');
  await fs.mkdir(skillsDir, { recursive: true });

  const pkg = JSON.parse(await fs.readFile(path.join(opts.packageDir, 'package.json'), 'utf8'));
  const name = pkg.skillet?.name ?? pkg.name.split('/').pop();
  const target = path.join(skillsDir, name);

  // 幂等：已存在先删
  await fs.rm(target, { force: true, recursive: true });

  if (process.platform === 'win32') {
    await fs.symlink(opts.packageDir, target, 'junction');
  } else {
    await fs.symlink(opts.packageDir, target);
  }

  return { linked: target };
}
```

**关键行为**：

- `~/.agents/skills/` 不存在时自动创建，不报错
- 已存在同名 skill 时覆盖（打印 warn）
- Windows 用 junction（无需管理员权限）
- 任何 IO 失败友好打印 + **非 0 退出不阻断 npm 安装**（用 `try/catch` 包）——installer 失败不能让 `npm install` 整个 fail

### 9.4 验收命令

```bash
pnpm --filter @skillet/install-script run test
# 手动
cd /tmp && mkdir fake-skill && cd fake-skill
echo '{"name":"@test/fake","skillet":{"name":"fake"}}' > package.json
SKILLET_SKILLS_HOME=/tmp/fake-home node /path/to/install-script/bin.js
ls -la /tmp/fake-home/skills/   # 应看到 fake -> /tmp/fake-skill 的软链
```

---

## 10. Day 7 · CLI · publish / stats / link

### 10.1 目标

三条辅助命令就位，MVP 的完整命令面板齐了。

### 10.2 交付

| 路径 | 内容要点 |
|---|---|
| `packages/cli/src/commands/publish.ts` | `spawn('npm', ['publish'], { cwd: distDir })`，透传 stdio；`--dry-run` 加 `--dry-run` 标志 |
| `packages/cli/src/commands/stats.ts` | `fetch('https://api.npmjs.org/downloads/range/last-week/<pkg>')`，解析 JSON，表格打印 |
| `packages/cli/src/commands/link.ts` | 调用 `@skillet/install-script` 的 `install()`，但传入 `packageDir = cwd/dist` |
| `packages/cli/src/__tests__/stats.test.ts` | 用 msw 或 undici MockAgent 模拟 API |

### 10.3 `stats` 输出样例

```
$ skillet stats @me/skillet-pr-review
📦 @me/skillet-pr-review

  日期           下载量
  2026-04-17       0
  2026-04-18       2
  2026-04-19       5
  2026-04-20      12
  2026-04-21      11
  2026-04-22       8
  2026-04-23      14

  合计（7 天）：52
```

### 10.4 验收命令

```bash
pnpm --filter @skillet/cli run test
skillet publish --dry-run     # 在 dist/ 目录下，看到 npm dry-run 输出
skillet stats react           # 能打印下载量（react 一定有数据）
skillet link                  # 在 dist/ 目录下，创建软链到 ~/.agents/skills/
```

---

## 11. Day 8 · pr-review 示例打磨

### 11.1 目标

`examples/pr-review` 是项目的"门面"，必须**人工跑过 5 个真实 PR**，评审质量经得起看。

### 11.2 交付

| 路径 | 内容 |
|---|---|
| `examples/pr-review/skillet.ts` | 完整 `defineSkill` 调用，3 steps |
| `examples/pr-review/prompts/review.md` | 评审提示词（含 few-shot） |
| `examples/pr-review/prompts/format.md` | 格式化提示词 |
| `examples/pr-review/package.json` | name: `@skillet/example-pr-review`，version 0.0.1 |
| `examples/pr-review/README.md` | 用法 + 预期输出截图 |
| `examples/pr-review/dist/` | 已构建产物（gitignore 但在 CI 验证） |

### 11.3 质量评测

找 5 个公开 PR（React/Vue/Vite/自己的项目各抽一个），人工比对：

| PR | 预期问题数 | skill 实际找出 | 精度 ≥ 60% |
|---|---|---|---|
| facebook/react#xxxx | — | — | ☐ |
| vuejs/core#xxxx | — | — | ☐ |
| vitejs/vite#xxxx | — | — | ☐ |
| 自己项目 A | — | — | ☐ |
| 自己项目 B | — | — | ☐ |

**没达到 60% 就回炉打磨 prompt**，不到 60% 不算这天过。

### 11.4 验收命令

```bash
cd examples/pr-review && skillet build && skillet link
# 在 Claude Code 里试 5 个 PR，记录结果
```

---

## 12. Day 9 · 端到端联调 + 10 Case

### 12.1 目标

把 spec 第 9 节的 **10 条 case** 全部跑绿。

### 12.2 交付

| 路径 | 内容 |
|---|---|
| `tests/e2e/cases.test.ts` | 10 条 case 全部自动化（能自动的） |
| `tests/e2e/manual-checklist.md` | 需要人工验证的 case（Claude Code 里的交互） |

### 12.3 10 Case 自动化矩阵

| # | 类型 | 自动化方式 |
|---|---|---|
| 1 | `skillet build` 成功 | vitest + fs 断言 |
| 2 | schema 字段缺失报错 | vitest + catch error |
| 3 | 非法 `kind` 类型错 | `tsc --noEmit` 跑 fixture |
| 4 | `skillet publish` 成功 | 用 verdaccio 本地 registry + `--dry-run` |
| 5 | `npm install` 自动链接 | shell 脚本 + verdaccio + tmp HOME |
| 6 | Claude Code 识别 skill | **人工** |
| 7 | 触发 skill 输出评审 | **人工** |
| 8 | `~/.agents/skills/` 不存在时友好处理 | vitest + tmp dir |
| 9 | 断网 `skillet build` 成功 | 用 `--network=none` 容器 or unset registry |
| 10 | `skillet stats` 输出 | vitest + undici MockAgent |

### 12.4 验收命令

```bash
pnpm run test:e2e         # 8 条自动化过
# 手动跑 case 6 / 7，记录截图到 manual-checklist.md
```

**通过标准**：10 条 case 中 ≥ 7 条通过。

---

## 13. Day 10 · Demo / README / 发布

### 13.1 目标

把 MVP 产出物组装成"对外交付物"。

### 13.2 交付

| 交付物 | 位置 | 验收 |
|---|---|---|
| 60 秒 demo 视频 | `docs/demo.mp4` + GitHub/YouTube | 按 spec 第 10 节台词一遍过 |
| 根目录 `README.md` | 含：定位一句话 / 安装 / 5 行代码上手 / demo 视频嵌入 / 架构图 | 别人扫完 1 分钟能明白 |
| `CHANGELOG.md`（changesets 生成） | — | — |
| 发布 `@skillet/*` 到 npm | 4 个包 + 1 个 example 全部 `0.1.0` | `npm info @skillet/cli` 有数据 |
| GitHub release v0.1.0 | 含 demo 视频和 changelog | 可公开访问 |
| X/HN 公告草稿 | `docs/announce.md` | 待发 |

### 13.3 验收命令

```bash
pnpm changeset version
pnpm -r run build
pnpm -r publish --access public
git tag v0.1.0 && git push --tags
# 验证
npm info @skillet/cli
npm install -g @skillet/cli && skillet --help
```

---

## 14. 测试策略

### 14.1 金字塔

```mermaid
graph TB
    E2E["端到端（10 case）<br/>~10 个"]
    INTG["集成（编译器全链路）<br/>~20 个"]
    UNIT["单测（纯函数）<br/>~50 个"]

    E2E --> INTG --> UNIT

    style E2E fill:#7c2d12,stroke:#fb923c,color:#fff
    style INTG fill:#713f12,stroke:#facc15,color:#fff
    style UNIT fill:#065f46,stroke:#34d399,color:#fff
```

### 14.2 每层的工具

| 层 | 工具 | 目标覆盖率 |
|---|---|---|
| 单测 | vitest + `@vitest/coverage-v8` | 核心包（core / compiler）≥ 80% |
| 集成 | vitest + fs fixtures | 覆盖"defineSkill → 产物文件"全链 |
| E2E | vitest + verdaccio（本地 npm） + tmp HOME | 覆盖 10 case 中 8 条 |
| 人工 | Claude Code 实操 | case 6 / 7 |

### 14.3 CI 矩阵

```yaml
# .github/workflows/ci.yml （简化示意）
jobs:
  lint:      runs biome check
  test:      runs vitest --run
  build:     runs pnpm -r build
  e2e:       runs E2E 脚本（仅主分支，需 verdaccio）
```

---

## 15. 风险与变更控制

| 风险 | 变更信号 | 应对 |
|---|---|---|
| Claude Code 的 skill 规范 Day 5 前变了 | 官方博客更新 / Slack 通知 | `SkillIRSchema.schemaVersion` 升 1，renderSkillMd 多一个 branch |
| ts-morph 对某些 TS 5.x 特性解析异常 | Day 3 发现 fixture 报错 | 退到直接 `typescript` 原生 API，多花 1 天 |
| npm publish 要求 2FA | Day 7 尝试发布失败 | 提前在 npm 设好 automation token |
| 某条 E2E case 自动化太重 | Day 9 实测超 2 小时 | 降级为人工 case，记入 manual-checklist |

**硬规则**：任何一天的验收命令 fail 超过 2 小时 → **停下来复盘**，不硬推后续。

---

## 16. 已决问题（原未决，2026-04-24 决定）

| # | 问题 | 决策 | 影响 |
|---|---|---|---|
| 1 | `@skillet/*` npm scope 是否可用 | ✅ **可用，已锁定** | Day 1 可直接用这个 scope 命名所有包 |
| 2 | 宿主 skills 目录位置 | ✅ **`~/.agents/skills/`**（用户自配的统一 agent skills 根目录） | Day 6 install-script 默认路径；环境变量 `SKILLET_SKILLS_HOME` 覆盖；Windows 上用 `%USERPROFILE%\.agents\skills\` |
| 3 | `skillet.ts` 是否允许 `import` 常量 | ✅ **允许静态可求值的 `const` 引用** | Day 3 解析器扩展：见 [6.3 算法](#63-extractdefineskillarg-的算法人话版)；动态表达式（函数调用、`let`、`${fn()}`）仍然拒绝 |

### 新引入的隐性约束

决策 #3 放宽后，引入一条硬约束：**skillet.ts 编译必须是纯静态的**，不允许任何运行时副作用。这由 Day 3 的解析器强制执行，保持为 D 预留的第 ① 个钉子（IR 可序列化）。

---

## 文档状态

- **版本**：v0.2（3 个未决问题已决）
- **日期**：2026-04-24
- **范围**：10 工作日 sprint 的实现分解
- **前置**：`skillet-mvp.md` v0.2
- **状态**：🟢 已定稿，可开工

---

> **Plan 的核心一句话：**
> 每一天只做一件事，每一件事有一行命令证明它做完了。
