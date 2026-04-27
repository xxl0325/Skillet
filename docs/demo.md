# 60 秒 Demo 脚本

与 [spec 第 10 节](../specs/skillet-mvp.md#10-60-秒-demo-脚本) 对齐。录屏时建议 1080p、终端字号偏大、侧边打开 `dist/` 文件树。

## 时间轴

| 时段 | 场景 | 操作 |
|------|------|------|
| 0–5s | 铺垫 | 「我要审 PR，用 Skillet 构建 skill，手写 JSON。」 |
| 5–15s | 编辑 | 打开 `examples/pr-review/skillet.ts` 或 `prompts/review.md`，改一行可见文字。 |
| 15–20s | 编译 | `skillet build`，镜头扫过 `dist/`（`SKILL.md`、`skill.ir.json`）。 |
| 20–30s | 发布 | `skillet publish --dry-run`（真发版再展示 npm 页）。 |
| 30–40s | 安装 / 链接 | `skillet link` 或 `npm install` 后展示 `~/.agents/skills/` 软链。 |
| 40–55s | 使用 | 在 Claude Code（或同类）里用触发词，展示评审输出。 |
| 55–60s | 收尾 | 「产物是标准 Skill 包 + 可序列化 IR，宿主只读本地 skills 目录。」 |

## 逐秒台词（可直接念）

1. **0–5s**：「我要给一个项目做 PR review。我不手写 skill 目录结构，我用 Skillet 从 TypeScript 编译出来。」
2. **5–15s**：（指屏幕）「这是带类型的 `defineSkill`，prompt 在独立 md 里，改完能走编译器校验。」
3. **15–20s**：「`skillet build` —— 这边是标准 `SKILL.md` 和 `skill.ir.json`，IR 可存盘、可 diff。」
4. **20–30s**：「`publish` 走 npm；dry-run 先看包内容对不对。」
5. **30–40s**：「装完 postinstall 会链到 `~/.agents/skills`，没开 postinstall 就用 `skillet link`。」
6. **40–55s**：「在 Agent 里说『帮我 review』—— 触发 skill，输出结构化评审。」
7. **55–60s**：「整条链路本地闭环，skill 就是普通 npm 包。」

## 视频文件

- 推荐导出为 **`docs/demo.mp4`**（或上传 YouTube / 哔哩，在根 `README.md` 里换成链接）。
- 若文件较大，可用 Git LFS 或只托管在 Release 附件。
