# Skillet MVP · 2 周冲刺规格

> 本文档是 [`skillet-design.md`](./skillet-design.md) 的 **MVP 切片**。
> 原文档描述终态愿景，本文档描述第一个能演示的版本。

---

## 目录

- [1. MVP 目标与成功定义](#1-mvp-目标与成功定义)
- [2. 范围决策（做什么 / 不做什么）](#2-范围决策做什么--不做什么)
- [3. 架构分层：B 作为 IR](#3-架构分层b-作为-ir)
- [4. Skill Schema v0](#4-skill-schema-v0)
- [5. 编译产物规范](#5-编译产物规范)
- [6. 安装机制（npm → Claude Code）](#6-安装机制npm--claude-code)
- [7. 示例 Skill：pr-review](#7-示例-skillpr-review)
- [8. 两周 Sprint 任务清单](#8-两周-sprint-任务清单)
- [9. 10 条验收 Case](#9-10-条验收-case)
- [10. 60 秒 Demo 脚本](#10-60-秒-demo-脚本)
- [11. 为 D 预留的 3 个钉子](#11-为-d-预留的-3-个钉子)
- [12. 风险与退出条件](#12-风险与退出条件)
- [13. 技术栈与工程基础](#13-技术栈与工程基础)

---

## 1. MVP 目标与成功定义

### 观众

1. **自己 / 技术合伙人**：证明方向可落地
2. **技术朋友 / 社区**：能看懂、能 star、能讨论
3. **投资人 / 决策者**：30 秒 demo 就能 get 差异化

### 成功的唯一判断标准

> **"在一台本机上，60 秒内走完『写 DSL → 编译 → npm publish → 在 Claude Code 里装好 → 跑一次 PR 审查』的全流程。"**

做到这一句话 = MVP 成功。做不到 = 不管做了多少别的功能，都失败。

### 不是目标

- 不证明"业务同事也能用"（对话式 D 是 Phase 2）
- 不证明"企业治理可用"（RBAC/审批是 Phase 3）
- 不证明"有商业模式"（那是产品验证阶段的事）

---

## 2. 范围决策（做什么 / 不做什么）

### 五动词 MVP 地图

| 动词 | MVP 做到 | 砍掉的 | 原因 |
|---|---|---|---|
| **① 造 Build** | ✅ 硬做：CLI + TS DSL + 编译器 + 1 个模板 | 对话式、拖拽式、Web UI | 这是灵魂 |
| **② 管 Govern** | 🟡 骨架：本地目录即"项目"，Git 即版本 | RBAC、审批、团队、可见性 | MVP 只有"一个人" |
| **③ 分发 Distribute** | 🟡 骨架：`skillet publish` = `npm publish` 的薄封装 | 私有 registry、签名、SBOM、灰度 | 借 npm 生态 |
| **④ 跑 Run** | ❌ 全砍 | —— | 交给 Claude Code |
| **⑤ 看 Observe** | 🟡 影子：`skillet stats` 读 npm 公开下载量 | 运行时回传、错误率、成本、审计 | 需要 skill 里埋点，Phase 2 |

### 架构形态

- **纯本地、开源 CLI**（Node.js / TypeScript 实现）
- 无 Web UI、无账号系统、无数据库、无云端服务
- 安装方式：`npm install -g @skillet/cli`

---

## 3. 架构分层：B 作为 IR

```mermaid
graph TB
    subgraph L3["🧑 用户层（MVP 只做手写 TS）"]
        HAND["手写 TS DSL"]
        FUTURE1["Phase 2:<br/>对话式 Agent"]
        FUTURE2["Phase 3:<br/>YAML / 拖拽"]
    end

    subgraph L2["🧩 统一 IR 层（本 MVP 重心）"]
        TS["skillet.ts<br/>defineSkill({...})"]
        JSON["序列化 IR<br/>skill.ir.json"]
    end

    subgraph L1["📦 产物层（标准规范）"]
        DIR["dist/<br/>├─ SKILL.md<br/>├─ scripts/<br/>├─ prompts/<br/>└─ package.json"]
        NPM[("npm 包<br/>@scope/skill-name")]
    end

    subgraph L0["⚡ 宿主层（不做，借生态）"]
        CC["Claude Code<br/>读取 ~/.agents/skills/"]
    end

    HAND --> TS
    FUTURE1 -.Phase 2.-> JSON
    FUTURE2 -.Phase 3.-> TS
    TS -->|skillet build<br/>提取 AST| JSON
    JSON -->|渲染模板| DIR
    DIR -->|skillet publish| NPM
    NPM -->|npm install| CC

    style L2 fill:#713f12,stroke:#facc15,color:#fff
    style L1 fill:#065f46,stroke:#34d399,color:#fff
    style L3 fill:#1e3a8a,stroke:#60a5fa,color:#fff
    style L0 fill:#4c1d95,stroke:#a78bfa,color:#fff
```

**关键约束**：

- `defineSkill()` 必须是**纯声明式**，参数能 100% 序列化为 JSON
- 编译流程是 **TS → JSON IR → Claude Skill**，不是 TS → Skill 直出
- 这样未来 Agent 只需吐 JSON IR，不需要生成 TS 代码

---

## 4. Skill Schema v0

### `skillet.ts` 最小 schema

```typescript
import { defineSkill } from '@skillet/core';

export default defineSkill({
  // 必填：标识
  name: 'pr-review',
  version: '0.1.0',
  description: '审查当前 git diff，输出 Markdown 评审意见',

  // 必填：激活条件（会写进 SKILL.md 的 frontmatter）
  triggers: [
    '审查代码',
    '帮我 review PR',
    'code review',
  ],

  // 可选：允许使用的工具
  allowedTools: ['Bash', 'Read', 'Grep'],

  // 核心：流程节点（为 D 预埋的一等公民）
  steps: [
    {
      id: 'collect-diff',
      kind: 'shell',
      description: '拿到当前分支 vs main 的 diff',
      command: 'git diff main...HEAD',
      output: 'diff',
    },
    {
      id: 'review',
      kind: 'prompt',
      description: '让 LLM 评审 diff',
      promptFile: './prompts/review.md',
      inputs: { diff: '@collect-diff.output' },
      output: 'review',
    },
    {
      id: 'format',
      kind: 'prompt',
      description: '格式化为 Markdown 评论',
      promptFile: './prompts/format.md',
      inputs: { review: '@review.output' },
    },
  ],

  // 可选：附带文件（编译时复制到产物）
  files: [
    './prompts/review.md',
    './prompts/format.md',
  ],
});
```

### Step 的 3 种 kind（MVP 只做这 3 种）

| kind | 含义 | 编译后在 SKILL.md 里变成 |
|---|---|---|
| `shell` | 执行 shell 命令 | "执行命令 `xxx`，把输出存为变量 `$output`" |
| `prompt` | 调 LLM（由宿主的模型跑） | "用 `./prompts/xxx.md` 模板提问，填入 `$input`" |
| `tool` | 调 Claude Code 内置工具 | "调用 `Bash` 工具运行 `xxx`" |

**砍掉的（Phase 2 再做）**：`if` / `loop` / `parallel` / 自定义 JS 函数 / 外部 MCP 工具。

### 两个约定俗成的小语法

1. **Step 输出引用**：`@stepId.output` 表示引用另一个 step 的输出。
   - 例：`inputs: { diff: '@collect-diff.output' }`
   - 编译器会在 SKILL.md 里翻译成"使用步骤 1 的输出 `$diff`"。
2. **Prompt 模板变量**：`{{varName}}` 是最朴素的字符串替换，不做 Jinja/Handlebars。
   - 例：`prompts/review.md` 里写 `{{diff}}`，编译时不处理，由 Claude 在运行时读到变量后自己填。
   - Phase 2 需要更强模板能力时再扩展，MVP 不做。

### 为什么是声明式而不是 `async run(ctx)` 自由代码

- **能序列化**：JSON IR 是所有上层形态的统一目标
- **能审计**：一眼看出这个 skill 会干什么（没有藏着的 JS 闭包）
- **能生成**：Agent（Phase 2 的 D）输出 JSON 就完了，不需要写 TS 代码

---

## 5. 编译产物规范

### `skillet build` 后的目录结构

```
dist/
├── SKILL.md                    # 主入口，Claude Code 认这个文件
├── package.json                # npm 元数据 + postinstall 脚本
├── skill.ir.json               # 序列化的 IR（给工具链用）
├── prompts/
│   ├── review.md
│   └── format.md
└── scripts/
    └── install.js              # npm postinstall：链到 ~/.agents/skills/
```

### `SKILL.md` 生成样例

```markdown
---
name: pr-review
description: 审查当前 git diff，输出 Markdown 评审意见
allowed-tools: Bash, Read, Grep
---

# PR Review

当用户说"审查代码"、"帮我 review PR"、"code review"时激活。

## 步骤

### 1. 收集 diff

执行命令，把输出存为 `$diff`：

\`\`\`bash
git diff main...HEAD
\`\`\`

### 2. 让 LLM 评审

用 `prompts/review.md` 作为提示词，填入 `$diff`，输出存为 `$review`。

### 3. 格式化为 Markdown 评论

用 `prompts/format.md` 作为提示词，填入 `$review`，输出为最终答复。
```

### `package.json` 样例

```json
{
  "name": "@myorg/skillet-pr-review",
  "version": "0.1.0",
  "description": "审查当前 git diff",
  "skillet": { "schemaVersion": 0 },
  "scripts": {
    "postinstall": "node scripts/install.js"
  },
  "files": ["SKILL.md", "prompts/", "skill.ir.json", "scripts/"]
}
```

---

## 6. 安装机制（npm → Claude Code）

### 流程

```mermaid
sequenceDiagram
    participant U as 用户
    participant NPM as npm
    participant FS as 本机文件系统
    participant CC as Claude Code

    U->>NPM: npm install @myorg/skillet-pr-review
    NPM->>FS: 解压到 node_modules/
    NPM->>FS: 触发 postinstall: scripts/install.js
    FS->>FS: 创建软链<br/>~/.agents/skills/pr-review<br/>→ node_modules/.../@myorg/skillet-pr-review
    CC->>FS: 启动时扫描 ~/.agents/skills/
    CC->>U: 识别到新 skill，可用
```

### `scripts/install.js` 的职责

1. 定位宿主 skills 目录（默认 `~/.agents/skills/`，可用 `SKILLET_SKILLS_HOME` 环境变量覆盖）
2. 创建软链（symlink）：`~/.agents/skills/<skill-name>` → 当前包目录
3. 失败时打印清晰的错误（目录不存在、权限不足等）

### 为什么用 symlink 而不是复制

- 升级时 `npm update` 自动生效，不用重新 link
- 卸载时 `npm uninstall` 自动清理
- 本质上让 npm 的生命周期管理 = skill 的生命周期管理

---

## 7. 示例 Skill：pr-review

完整目录：

```
examples/pr-review/
├── skillet.ts              # DSL 源（第 4 节已给）
├── prompts/
│   ├── review.md           # 评审提示词
│   └── format.md           # 格式化提示词
├── package.json            # name: @skillet/example-pr-review
└── README.md               # 使用说明
```

### `prompts/review.md`（示意）

```markdown
你是一位资深代码评审员。请审查以下 diff：

<diff>
{{diff}}
</diff>

重点关注：
1. 逻辑错误和边界条件
2. 性能隐患
3. 命名和可读性
4. 测试覆盖

输出 3-5 条最重要的问题，每条包含：文件名、行号、问题、建议。
```

### `prompts/format.md`（示意）

```markdown
把以下评审意见格式化为 GitHub PR 评论的 Markdown：

<review>
{{review}}
</review>

要求：
- 用 ✅ / ⚠️ / ❌ 分级
- 每条问题带文件链接
- 末尾给一个总结性评分（1-5 星）
```

---

## 8. 两周 Sprint 任务清单

```mermaid
gantt
    title Skillet MVP · 10 工作日
    dateFormat  YYYY-MM-DD
    axisFormat  %m-%d

    section 第 1 周：核心链路
    monorepo + tooling         :d1, 2026-04-27, 1d
    @skillet/core (defineSkill) :d2, 2026-04-28, 1d
    @skillet/compiler (TS→IR)   :d3, 2026-04-29, 1d
    @skillet/compiler (IR→Skill):d4, 2026-04-30, 1d
    @skillet/cli build 命令     :d5, 2026-05-01, 1d

    section 第 2 周：分发与 Demo
    postinstall 链接脚本        :d6, 2026-05-04, 1d
    @skillet/cli publish/stats  :d7, 2026-05-05, 1d
    pr-review 示例完整打磨      :d8, 2026-05-06, 1d
    端到端联调 + 10 条 case     :d9, 2026-05-07, 1d
    Demo 视频 + README + 发布   :d10, 2026-05-08, 1d
```

### 按天拆解

| Day | 交付 | 验收点 |
|---|---|---|
| 1 | monorepo（pnpm workspace）+ TS + lint + CI 跑通 | `pnpm build` 全绿 |
| 2 | `@skillet/core`：`defineSkill()` + Schema 类型 | 类型错误能被 tsc 捕获 |
| 3 | `@skillet/compiler`：TS → IR（AST 提取） | 跑 example，输出 `skill.ir.json` |
| 4 | `@skillet/compiler`：IR → Claude Skill 目录 | 产物可读、SKILL.md 符合规范 |
| 5 | `@skillet/cli`：`skillet build` 命令 | CLI 能编译 example |
| 6 | `scripts/install.js`：npm postinstall 链接 | `npm i` 后 `~/.agents/skills/` 有软链 |
| 7 | `skillet publish`（封装 npm publish）+ `skillet stats` | 能发到 npm、能读下载量 |
| 8 | pr-review 示例 prompts 打磨，真能审出 bug | 人工评测 5 个真实 PR |
| 9 | 跑完 10 条 case，修所有 bug | 全绿 |
| 10 | 录制 60 秒 demo 视频 + 写 README + 发 Twitter/GitHub | 视频能讲完整故事 |

### 包结构

```
skillet/
├── packages/
│   ├── core/              # defineSkill + 类型
│   ├── compiler/          # TS → IR → Claude Skill
│   ├── cli/               # skillet 命令
│   └── install-script/    # postinstall 脚本（可打到任何 skill 包里）
├── examples/
│   └── pr-review/
└── specs/
    ├── skillet-design.md  # 终态愿景
    └── skillet-mvp.md     # 本文档
```

---

## 9. 10 条验收 Case

每条都是"输入 → 预期结果"格式，第 10 天必须全绿。

| # | 输入 | 预期结果 |
|---|---|---|
| 1 | 对 `examples/pr-review/skillet.ts` 跑 `skillet build` | 产出 `dist/SKILL.md`、`dist/skill.ir.json`、`dist/prompts/*.md` |
| 2 | `skillet build` 时 schema 字段缺失（如漏 `name`） | 明确报错：`skillet.ts:3 missing required field "name"` |
| 3 | `defineSkill` 传入非法 `step.kind`（比如 `"foo"`） | tsc 阶段就报类型错误 |
| 4 | 对产出的 `dist/` 跑 `skillet publish` | 成功 `npm publish`，能在 npmjs.com 查到 |
| 5 | 另一台机器 `npm install @myorg/skillet-pr-review` | postinstall 自动创建 `~/.agents/skills/pr-review` 软链 |
| 6 | 装完后启动 Claude Code | 识别到 pr-review skill，出现在可用列表 |
| 7 | 在仓库里改一行代码，对 Claude 说"帮我审这次改动" | 触发 pr-review skill，输出 Markdown 评审 |
| 8 | `~/.agents/skills/` 目录不存在时跑 `npm install` | 友好提示并自动创建目录 |
| 9 | 断网时跑 `skillet build` | 正常编译（不依赖网络）|
| 10 | `skillet stats @myorg/skillet-pr-review` | 打印最近 7 天 npm 下载量 |

---

## 10. 60 秒 Demo 脚本

### 时间轴

| 时段 | 场景 | 操作 |
|---|---|---|
| 0-5s | 铺垫 | "我要审一个 PR，不写 skill，用 Skillet 构建" |
| 5-15s | 编辑 | 打开 `skillet.ts`，改一行 prompt |
| 15-20s | 编译 | `skillet build`，展示 `dist/` 产物 |
| 20-30s | 发布 | `skillet publish`，展示 npm 页面 |
| 30-40s | 安装 | 另开终端 `npm install`，展示 `~/.agents/skills/` 软链 |
| 40-55s | 使用 | 在 Claude Code 里触发，展示评审输出 |
| 55-60s | 对比 | "Refly/Dify 在这一步还要回中心服务器，Skillet 不用" |

### 逐秒台词

- **0-5s**："我要给一个开源项目审 PR。我今天不写 skill，我用 Skillet 构建 skill。"
- **5-15s**：（屏幕显示 `skillet.ts`）"这是 TypeScript 写的 skill 定义，有类型、有补全、有编译检查。我改一行 prompt。"
- **15-20s**：`skillet build` → 展示 `dist/` 产物，"看，这是标准 Claude Skill 包。"
- **20-30s**：`skillet publish` → 展示 npm 页面。"它现在就是一个 npm 包。"
- **30-40s**：另一台机器或另一个目录 `npm install @me/pr-review`，展示 `~/.agents/skills/` 里多了个软链。
- **40-55s**：打开 Claude Code，"审查我最近的改动" → skill 触发 → 输出评审。
- **55-60s**："Refly 和 Dify 在这一步还在等中心服务器。Skillet 不用。"

---

## 11. 为 D 预留的 3 个钉子

MVP 阶段不实现 D（对话式生成），但架构上必须现在就留好口子。

| 钉子 | MVP 阶段做什么 | Phase 2 怎么接入 |
|---|---|---|
| **① 纯声明式 API** | `defineSkill()` 不接受 JS 函数、不藏闭包，全是可 JSON 化的字段 | Agent 直接吐 JSON，传进 `defineSkill.fromJSON()` 即可 |
| **② 步骤是一等公民** | Schema 里有 `steps: Step[]`，每个 Step 有 `id`、`kind`、`inputs`、`output` | Agent 按"分解流程"生成 steps，每步绑工具/文件 |
| **③ IR 可双向序列化** | `skillet build` 产物里固定包含 `skill.ir.json` | Agent 生成的 JSON 可被反渲染成可读的 `skillet.ts` 供用户改 |

**一句话**：Phase 2 的 Agent 不需要懂 TypeScript，只需要懂 Schema。

---

## 12. 风险与退出条件

| 风险 | 严重度 | 对策 | 触发退出的信号 |
|---|---|---|---|
| Claude Code 的 skill 规范改了 | 🟠 高 | 关注官方 changelog，编译器用 schemaVersion 做兼容 | 官方弃用当前格式 |
| npm postinstall 在某些环境被禁 | 🟡 中 | 提供 `skillet link` 手动命令作为 fallback | 主流企业全面禁用 |
| PR 审查的 prompt 效果不稳定 | 🟡 中 | 打磨 prompts + 提供 "regenerate" 建议 | 审查质量长期低于人工 |
| DSL 比想象中难用 | 🟠 高 | 2 周内只做 3 种 step kind，不扩张 | 写一个 skill 超过 30 行 |
| 冷启动没人用 | 🔴 高 | Demo 视频 + 发 HN / X，官方做 3-5 个标杆 skill | 首月 star < 50 |

### 退出条件（MVP 失败的信号）

第 10 天结束时如果 **10 条验收 case 通过 < 7 条**，停下来复盘，不硬推后续。

---

## 13. 技术栈与工程基础

> 这一节是 Day 1 开工前必须钉死的决策。
> 选型原则：**最少的组件 + 最成熟的生态 + 最快的反馈循环**。

### 13.1 选型总表

| 层 | 选型 | 版本锁定 | 角色 |
|---|---|---|---|
| 运行时 | Node.js | `>=20.0.0` (LTS) | 执行环境 |
| 语言 | TypeScript | `^5.4.0` | 源码语言 |
| Monorepo | pnpm workspace | `^9.0.0` | 多包管理 |
| 打包 | tsup | `^8.0.0` | 库/CLI 打包（ESM + dts） |
| CLI 框架 | commander | `^12.0.0` | 命令/子命令路由 |
| CLI 交互 | prompts | `^2.4.2` | 交互输入 |
| CLI 着色 | picocolors | `^1.0.0` | 终端彩色输出 |
| TS 解析 | ts-morph | `^22.0.0` | 从源码提取 `defineSkill` 参数 |
| Schema | zod | `^3.23.0` | IR 校验 + 类型推断 |
| 测试 | vitest | `^1.6.0` | 单测 + 端到端 |
| Lint+Format | biome | `^1.8.0` | 代码规范 |
| 发布版本 | changesets | `^2.27.0` | 多包版本与 changelog |
| CI | GitHub Actions | — | pnpm + biome + vitest + tsup |
| npm 统计 | `api.npmjs.org` + 原生 `fetch` | — | 下载量查询 |

### 13.2 架构流中技术栈的位置

```mermaid
graph TB
    subgraph 源码["✍️ 用户源码"]
        TS_FILE["skillet.ts"]
    end

    subgraph 解析["🔎 解析：@skillet/core + compiler"]
        TSMORPH["ts-morph<br/>提取 defineSkill 参数 AST"]
        ZOD["zod<br/>校验 IR shape"]
    end

    subgraph 渲染["🏗️ 渲染：@skillet/compiler"]
        RENDER["IR → SKILL.md<br/>+ prompts/ + package.json"]
    end

    subgraph 命令["⌨️ 命令：@skillet/cli"]
        COMMANDER["commander 路由<br/>build / publish / stats / link"]
        PROMPTS["prompts 交互"]
        COLORS["picocolors 着色"]
    end

    subgraph 产物动作["📦 产物动作"]
        EXEC_NPM["child_process<br/>spawn npm publish"]
        SYMLINK["fs.symlink<br/>~/.agents/skills/"]
        FETCH_STATS["fetch<br/>api.npmjs.org"]
    end

    subgraph 工程["🛠️ 工程基础（横切）"]
        PNPM["pnpm workspace"]
        TSUP["tsup 构建"]
        VITEST["vitest 测试"]
        BIOME["biome lint/format"]
        CS["changesets 发版"]
        GHA["GitHub Actions"]
    end

    TS_FILE --> TSMORPH --> ZOD --> RENDER --> COMMANDER
    COMMANDER --> PROMPTS
    COMMANDER --> COLORS
    COMMANDER --> EXEC_NPM
    COMMANDER --> SYMLINK
    COMMANDER --> FETCH_STATS

    style 解析 fill:#713f12,stroke:#facc15,color:#fff
    style 渲染 fill:#065f46,stroke:#34d399,color:#fff
    style 命令 fill:#1e3a8a,stroke:#60a5fa,color:#fff
    style 产物动作 fill:#7c2d12,stroke:#fb923c,color:#fff
    style 工程 fill:#4c1d95,stroke:#a78bfa,color:#fff
```

### 13.3 Monorepo 布局（pnpm workspace）

```
skillet/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── biome.json
├── .changeset/
├── .github/workflows/ci.yml
├── packages/
│   ├── core/                 # @skillet/core：defineSkill + zod schema + 类型
│   ├── compiler/             # @skillet/compiler：TS→IR + IR→Skill
│   ├── cli/                  # @skillet/cli：skillet 命令（bin）
│   └── install-script/       # @skillet/install-script：postinstall 复用脚本
├── examples/
│   └── pr-review/            # 示例 skill，自举验证整条链路
└── specs/
    ├── skillet-design.md
    ├── skillet-mvp.md        # ← 本文
    └── skillet-mvp-plan.md   # 实现 plan
```

### 13.4 被明确砍掉的技术组件（MVP 不做）

| 砍掉 | 理由 |
|---|---|
| ESLint + Prettier | biome 已覆盖，不要两套 |
| Turbo / Nx | 4 个包无需额外缓存层 |
| Husky / lint-staged | 一个开发者，CI 兜底足够 |
| Storybook / 文档站 | README + 示例 + 视频 |
| Docker / Dockerfile | 纯 npm 包，不需要容器 |
| OTEL / 结构化日志 | `console.log` + picocolors |
| 自研 MCP Server | Claude Skill 规范不走 MCP |
| Playwright / e2e 浏览器测 | 无 UI |

### 13.5 Day 1 环境自检清单

开工前必须跑通以下命令，任一失败则先修环境：

```bash
node --version          # >= 20
pnpm --version          # >= 9
git --version           # >= 2.40
npm whoami              # 能查到已登录的 npm 账号（publish 用）
ls ~/.agents/skills/    # 目录可存在可不存在，postinstall 会自动创建
```

---

## 文档状态

- **版本**：v0.2（含技术栈）
- **日期**：2026-04-24
- **范围**：10 工作日 sprint
- **状态**：🟢 已定稿，进入实现 plan

---

> **MVP 结束时要能说的一句话：**  
> "我写了一个叫 Skillet 的 npm 包，它让你用 TypeScript 写 skill，编译成标准 Claude Skill，直接发 npm。`npm install` 就能装到 Claude Code 里用。"
