# @skillet/install-script

Postinstall helper for Skillet-generated skill packages.

安装任意 skill 包（比如 `npm i @me/skillet-pr-review`）后，自动在 `~/.agents/skills/<name>/`
创建指向该包的软链。这样 agent 宿主（Claude Code / Cursor / Codex 等任何读 `~/.agents/skills/`
的 agent）就能自动发现它。

## 行为

1. 读环境变量决定 skills 根目录：
   - `SKILLET_SKILLS_HOME`（显式覆盖）
   - 默认：`~/.agents`
2. 创建 `<root>/skills/`（如不存在）。
3. 读包根 `package.json`：skill name 优先来自 `skillet.name`，回退到 `name` 去掉 scope。
4. 若目标软链已存在，先删再建（幂等）。
5. 非 Windows 用 `symlink`；Windows 用 `junction`（无需管理员权限）。
6. **永远不让 `npm install` 整体失败**：任何 IO 错误都吞掉并 `warn`。

## CLI

```bash
# 在 skill 包根目录执行（cwd 必须是含 package.json 的包根）
cd /path/to/built-skill
SKILLET_SKILLS_HOME=/tmp/fake-home skillet-install
```

## 编程接口

```typescript
import { install } from '@skillet/install-script';

await install({
  packageDir: '/path/to/skill-pkg',
  skillsHome: '/custom/root', // optional
});
```
