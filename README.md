# Skillet

**用 TypeScript 写 Claude Skill，编译成可发布的 npm 包，装完自动链到 `~/.agents/skills/`。**

一分钟理解：你维护一份带类型的 `skillet.ts` + Markdown 提示词，`skillet build` 产出标准 Skill 目录（含 `SKILL.md`、`skill.ir.json`、`postinstall` 软链逻辑），`skillet link` / `npm install` 让本机 Agent 立刻能加载。

## 安装

```bash
pnpm install
pnpm build
# 全局 CLI（发版后）:
# npm i -g @skillet/cli && skillet --help
```

本地开发请直接用仓库里的 CLI：

```bash
node packages/cli/dist/bin.js --help
```

## 五上手（复制即用）

```typescript
import { defineSkill } from '@skillet/core';

export default defineSkill({
  name: 'hello',
  version: '0.1.0',
  description: 'Say hello when the user greets you',
  triggers: ['hello', 'hi'],
  steps: [{ id: 'hi', kind: 'shell', description: 'Print hi', command: 'echo hi' }],
});
```

然后：`skillet build` → `dist/` 即为可安装 Skill 包。

## 命令

| 命令 | 作用 |
|------|------|
| `skillet build` | `skillet.ts` → `dist/` |
| `skillet publish` | 在 `dist/` 里调 `npm publish` |
| `skillet stats <pkg>` | npm 下载量（7 天 / 30 天） |
| `skillet link` | 把 `dist/` 软链到 `~/.agents/skills/` |

环境变量：`SKILLET_SKILLS_HOME` 覆盖技能根目录（默认 `~/.agents`）。

## 示例

```bash
cd examples/pr-review
node ../../packages/cli/dist/bin.js build
node ../../packages/cli/dist/bin.js link
```

详见 [examples/pr-review/README.md](examples/pr-review/README.md)。

## 60 秒 Demo

台词与时间轴见 [docs/demo.md](docs/demo.md)。录好后可把视频放到 `docs/demo.mp4`，或上传到 YouTube 后在本文档替换链接。

## 架构

```mermaid
flowchart LR
  subgraph author["作者侧"]
    A["skillet.ts + prompts/"]
  end
  subgraph toolchain["Skillet"]
    B["@skillet/compiler<br/>TS → IR → 产物"]
    C["@skillet/cli<br/>build / publish / stats / link"]
  end
  subgraph out["产物"]
    D["dist/<br/>SKILL.md · skill.ir.json · package.json"]
  end
  subgraph host["宿主"]
    E["~/.agents/skills/&lt;name&gt;"]
    F["Claude Code / Cursor / …"]
  end

  A --> B --> D
  C --> B
  D --> E
  E --> F

  style A fill:#1e3a8a,stroke:#60a5fa,color:#fff
  style B fill:#065f46,stroke:#34d399,color:#fff
  style C fill:#713f12,stroke:#facc15,color:#fff
  style D fill:#4c1d95,stroke:#a78bfa,color:#fff
  style E fill:#7c2d12,stroke:#fb923c,color:#fff
  style F fill:#0f172a,stroke:#94a3b8,color:#fff
```

## 仓库结构

| 路径 | 包 |
|------|-----|
| `packages/core` | `@skillet/core` — `defineSkill`、Zod schema |
| `packages/compiler` | `@skillet/compiler` — 静态解析、渲染 |
| `packages/cli` | `@skillet/cli` — `skillet` 命令 |
| `packages/install-script` | `@skillet/install-script` — postinstall 软链 |
| `examples/pr-review` | 官方示例 skill |
| `tests/e2e` | MVP 10 case 自动化 + [人工清单](tests/e2e/manual-checklist.md) |

## 开发

```bash
pnpm run ci    # lint + build + packages 测试 + e2e（勿用裸命令 pnpm ci）
```

## 发版（维护者）

```bash
pnpm changeset
pnpm changeset version
pnpm build
# pnpm -r publish --access public
```

初始变更见 [CHANGELOG.md](CHANGELOG.md)。公告草稿：[docs/announce.md](docs/announce.md)。

## 许可证

各 `packages/*/package.json` 的发布字段为准；对外发版前请在仓库根目录补充 `LICENSE`。
