# @skillet/example-pr-review

Skillet 示例 skill：**从 git diff 自动生成 PR 评审意见**。

## 构建

```bash
# 项目根：pnpm install && pnpm build （已做过可跳过）
cd examples/pr-review
node ../../packages/cli/dist/bin.js build
ls dist/
# SKILL.md  package.json  prompts/  scripts/  skill.ir.json
```

## 本地试用（不发包）

```bash
cd examples/pr-review
node ../../packages/cli/dist/bin.js link
# => 软链建在 ~/.agents/skills/pr-review/ → examples/pr-review/dist/
```

之后在任何读 `~/.agents/skills/` 的 agent（Claude Code、Cursor、Codex 皆可）里
输入 "code review" / "帮我 review" / "审一下代码" 即可触发。

## 产物示意

```mermaid
graph LR
  A["skillet.ts"] -->|skillet build| B["dist/<br/>SKILL.md + prompts/ + ..."]
  B -->|skillet link| C["~/.agents/skills/pr-review"]
  C -->|trigger| D["Agent 宿主<br/>Claude Code / Cursor / Codex"]

  style A fill:#1e3a8a,stroke:#60a5fa,color:#fff
  style B fill:#713f12,stroke:#facc15,color:#fff
  style C fill:#065f46,stroke:#34d399,color:#fff
  style D fill:#7c2d12,stroke:#fb923c,color:#fff
```

## Skill 结构一览

| 步骤 | kind | 做什么 | 输入→输出 |
|---|---|---|---|
| `diff` | shell | `git diff main...HEAD` | —→`DIFF` |
| `review` | prompt | 4 维度评审 | `DIFF`→`REVIEW` |
| `format` | prompt | 整理为 PR 友好 markdown | `REVIEW`→stdout |

## 质量评测（人工，每个 PR 花 5-10 分钟）

按 [plan Day 8.3 节](../../specs/skillet-mvp-plan.md#113-质量评测) 要求，找 5 个真实 PR 手动评测精度：

| # | PR | 人工识别问题数 | skill 识别数 | 正确数 | 精度 |
|---|---|---|---|---|---|
| 1 | facebook/react#___ | — | — | — | __% |
| 2 | vuejs/core#___ | — | — | — | __% |
| 3 | vitejs/vite#___ | — | — | — | __% |
| 4 | 自己项目 A | — | — | — | __% |
| 5 | 自己项目 B | — | — | — | __% |

**通过标准：平均精度 ≥ 60%**。低于 60% 的要回炉打磨 `prompts/review.md`。

## 预期输出（文字示意）

在「有真实 diff」的仓库里触发后，`format` 步骤会接近下面结构（具体条数随 diff 变）：

```markdown
## 🐛 Bug
- [ ] … — `src/foo.ts:L10-L20` — …

## 🎨 风格
- [ ] …

## 🧪 测试
- 无

## ⚡ 性能
- [ ] …

---

**总计 N 条意见 · 按优先级：🐛 > 🧪 > ⚡ > 🎨**
```

截图：把 Claude Code（或你用的宿主）里一整段输出截屏，贴进 PR 或 `tests/e2e/manual-checklist.md` 的 Case 7 表格即可。

## 调整 prompt

全部逻辑都在 `prompts/*.md`，改完重新 `skillet build` 即可。
`skill.ir.json` 会自动更新，已链接的 skill 会立即生效（因为是软链）。
