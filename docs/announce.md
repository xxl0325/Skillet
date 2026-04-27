# 发布公告草稿（未发）

> 用途：X / Hacker News / 即刻 等渠道。发前请替换链接、账号、`@skillet/cli` 是否已上 npm。

---

## 英文短帖（X）

**Skillet** — write Claude Skills in TypeScript, `build` to a real npm package, auto-symlink to `~/.agents/skills/`. Typed `defineSkill`, static IR, no hand-maintained SKILL.md folders.

Repo: `https://github.com/<org>/Skillet`  
`npm i -g @skillet/cli` *(after publish)*

---

## 中文短帖

**Skillet**：用 TypeScript 写 Claude Skill，`skillet build` 出标准产物 + `skill.ir.json`，装包自动链到 `~/.agents/skills`。类型、静态解析、可发 npm。

仓库：`https://github.com/<org>/Skillet`  
发版后：`npm i -g @skillet/cli`

---

## Hacker News（Show HN）

**Show HN: Skillet – TypeScript to Claude Skills as npm packages**

Skillet compiles a `skillet.ts` + markdown prompts into a publishable skill layout (SKILL.md, package.json with postinstall, serialized IR). Includes `build`, `publish`, `stats`, and `link` for hosts that read `~/.agents/skills`.

We built it to keep skills in version control with real types and to avoid hand-editing skill folders.

Source: `https://github.com/<org>/Skillet`  
Demo script in repo: `docs/demo.md`

---

## Checklist 发前

- [ ] `npm info @skillet/cli` 可解析  
- [ ] 根 README Demo 链接有效（视频或占位）  
- [ ] CHANGELOG 与 tag `v0.1.0` 一致  
- [ ] 许可证各包一致  
