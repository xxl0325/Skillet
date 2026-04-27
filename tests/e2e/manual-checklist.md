# Skillet MVP · 人工验收清单

自动化测试跑完后，剩下这份清单需要在**真实 Claude Code 里**跑一遍。

## 前置

```bash
pnpm install
pnpm build
cd examples/pr-review
node ../../packages/cli/dist/bin.js build
node ../../packages/cli/dist/bin.js link
# => 软链已建在 ~/.agents/skills/pr-review/
```

## Case 6 · Claude Code 识别 skill

**目的**：确认 Claude Code（或其他宿主）加载了 `pr-review` skill。

1. 重启 Claude Code（或你用的 agent 宿主）
2. 查看 skills 列表 / 用 "列出可用 skills" 之类的命令
3. 预期：列表里出现 `pr-review`

| ✅/❌ | 说明 |
|---|---|
| ☐ | — |

**截图（可选）**：`![skills 列表](./screenshots/case6-skills.png)`

## Case 7 · 触发 skill 输出评审

**目的**：真实 PR 场景的端到端验证。

1. 在一个有改动的 git 仓库里（`git diff main...HEAD` 不为空）
2. 对 Claude Code 说："帮我 review 这个 PR"
3. 预期：agent 先跑 `git diff main...HEAD`，再按 `prompts/review.md` 产出 4 维度意见，最后按 `prompts/format.md` 格式化输出

| ✅/❌ | 说明 |
|---|---|
| ☐ | — |

**截图（推荐）**：将格式化后的 Markdown 评审贴到下方，或引用图片 `./screenshots/case7-review-output.png`。

<details>
<summary>粘贴评审输出（示例占位）</summary>

```markdown
（在此粘贴 agent 输出）
```

</details>

## Case 4 · skillet publish 成功（verdaccio 可选）

**目的**：确认 `skillet publish` 能真的发包。

两种做法（二选一即可）：

### A. 本地 verdaccio
```bash
npx verdaccio &             # 起本地 registry
npm adduser --registry http://localhost:4873
cd examples/pr-review
node ../../packages/cli/dist/bin.js build
node ../../packages/cli/dist/bin.js publish --registry http://localhost:4873
# 预期：发布成功，localhost:4873 网页能看到这个包
```

### B. 真 npm（要 npm 账号 + 2FA）
```bash
# 先把 package.json 里的 name 改成你自己的 scope
node ../../packages/cli/dist/bin.js publish --dry-run   # 先 dry-run
node ../../packages/cli/dist/bin.js publish             # 真发
```

| ✅/❌ | 方式 | 说明 |
|---|---|---|
| ☐ | A/B | — |

## pr-review 质量评测（Day 8.3）

找 5 个真实 PR，人工对比 skill 输出与实际问题。

| # | PR | 人工识别 | skill 识别 | 精度 | 通过? |
|---|---|---|---|---|---|
| 1 | facebook/react#___ | — | — | __% | ☐ |
| 2 | vuejs/core#___     | — | — | __% | ☐ |
| 3 | vitejs/vite#___    | — | — | __% | ☐ |
| 4 | 自己项目 A         | — | — | __% | ☐ |
| 5 | 自己项目 B         | — | — | __% | ☐ |

**通过标准**：平均精度 ≥ 60%。不达标回到 `examples/pr-review/prompts/review.md` 打磨。

## 自动化 case 总览

| # | 描述 | 自动化位置 | 状态 |
|---|---|---|---|
| 1 | skillet build 成功 | `tests/e2e/cases.test.ts` / `packages/cli/src/__tests__/build.e2e.test.ts` | ✅ |
| 2 | schema 字段缺失报错 | `tests/e2e/cases.test.ts` / `packages/core/src/__tests__/define.test.ts` | ✅ |
| 3 | 非法 kind 报错 | `tests/e2e/cases.test.ts` | ✅ |
| 4 | skillet publish 成功 | smoke（`npm --version` 可用）；完整流程见本文件 | 🟡 smoke |
| 5 | npm install 自动链接 | `tests/e2e/cases.test.ts`（调 install-script 等价） | ✅ |
| 6 | Claude Code 识别 skill | 人工 | ⏸ |
| 7 | 触发 skill 输出评审 | 人工 | ⏸ |
| 8 | skillsHome 不存在时友好处理 | `tests/e2e/cases.test.ts` + `install-script/__tests__/install.test.ts` | ✅ |
| 9 | 断网 skillet build 成功 | `tests/e2e/cases.test.ts` (`vi.stubGlobal('fetch', fail)`) | ✅ |
| 10 | skillet stats 输出 | `tests/e2e/cases.test.ts` + `packages/cli/src/__tests__/stats.test.ts` | ✅ |

**通过标准**：10 条 case 中 ≥ 7 条通过。当前自动化 7/10 ✅，加人工 case 6/7 通过即满足。
