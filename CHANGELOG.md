# Changelog

## 0.1.0 — 2026-04-24

MVP 首版：**Skills you can carry.**

### Added

- **`@skillet/core`**：`defineSkill` / `fromJSON`、`SkillIR` Zod schema、`SkillValidationError`。
- **`@skillet/compiler`**：`skillet.ts` 静态解析（ts-morph，支持 `const` / import 常量）、IR → Skill 产物（`SKILL.md`、`package.json`、`skill.ir.json`、`scripts/install.js`、prompts）。
- **`@skillet/cli`**：`build`、`publish`（npm 包装）、`stats`（npm downloads API）、`link`（调用 install-script）。
- **`@skillet/install-script`**：postinstall 将已安装包软链到 `~/.agents/skills/<name>`（Windows junction）；失败不阻断 `npm install`。
- **示例**：`examples/pr-review`（PR 评审三步骤 + few-shot prompts）。
- **测试**：packages 单测 + `tests/e2e/cases.test.ts`（10 case 中 8 条自动化，2 条人工见 `manual-checklist.md`）。

### Docs

- 根 `README.md`、`docs/demo.md`（60 秒 demo 脚本）、`docs/announce.md`（外发草稿）。
