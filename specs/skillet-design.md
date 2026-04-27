# Skillet · 企业级 Skill 平台设计文档

> **Skills you can carry.**  
> 一个让企业把业务 SOP 打造成**独立、可携、可治理** Skill 的平台。

---

## 目录

- [1. 名字由来](#1-名字由来)
- [2. 为什么做这个](#2-为什么做这个)
- [3. 一句话定位](#3-一句话定位)
- [4. 核心设计哲学](#4-核心设计哲学)
- [5. 系统架构总览](#5-系统架构总览)
- [6. Skill 包规范](#6-skill-包规范)
- [7. 平台五大能力](#7-平台五大能力)
- [8. 和 Refly 的对比](#8-和-refly-的对比)
- [9. 典型使用场景](#9-典型使用场景)
- [10. MVP 落地路线](#10-mvp-落地路线)
- [11. 风险与权衡](#11-风险与权衡)
- [12. 备选名字](#12-备选名字)

---

## 1. 名字由来

**Skillet** 有三重含义：

| 层次 | 含义 |
|---|---|
| 字面 | Skill + let，一个**小而完整**的 Skill 单元 |
| 比喻 | 煎锅，拿出来就能用，**不用在线、不用等外卖** |
| 技术 | 7 个字母，好拼、好念、好搜 |

**Slogan**：`Skills you can carry.`（能带走的技能）

---

## 2. 为什么做这个

### 痛点

目前主流 AI Agent 工具有两类，各有问题：

| 类型 | 代表 | 问题 |
|---|---|---|
| 工作流平台 | Dify、n8n、Refly | **执行强依赖中心**，中心挂则全挂；数据要过平台；企业不敢用 |
| 代码框架 | LangChain、AutoGen | 灵活但要写大量样板；没有治理、没有资产沉淀 |

### 观察

企业真正需要的是**"Agent 时代的 Docker"**：

- 本地造、本地签、本地分发、本地跑
- 平台只负责**造和管**，不负责**跑**

Skillet 就是这个定位的基础设施。

---

## 3. 一句话定位

> **Skillet = "造 Skill 的 Xcode" + "管 Skill 的 App Store"。**

Skill 包在 Skillet 里设计、打包、签名、分发；  
一旦下发，就是**独立的 U 盘**——在哪都能跑，不回中心。

---

## 4. 核心设计哲学

### 核心原则：编译时依赖平台，运行时完全独立

```mermaid
graph TB
    subgraph 现有方案["❌ 现有方案（Refly / Dify）"]
        D1["开发时"] --> DP["中心平台"]
        D2["运行时"] --> DP2["还要回中心平台"]
        DP2 --> ER["中心挂 = 全挂"]
    end

    subgraph Skillet方案["✅ Skillet 方案"]
        S1["开发时"] --> SP["中心平台<br/>（造、管、分发）"]
        S2["运行时"] --> SL["Skill 包自带执行代码<br/>嵌入任意宿主"]
        SL --> OK["中心挂也无影响"]
    end

    style ER fill:#7c2d12,stroke:#fb923c,color:#fff
    style OK fill:#065f46,stroke:#34d399,color:#fff
```

### 三个不变量

1. **Skill 是独立交付物**：不是"遥控器"，是"安装包"
2. **数据不出企业**：敏感数据永远只在运行侧
3. **五个动词闭环**：造 → 管 → 分发 → 跑 → 看

---

## 5. 系统架构总览

```mermaid
graph TB
    subgraph 用户["👤 用户层"]
        BIZ["业务同事"]
        DEV["开发者"]
        ADMIN["管理员"]
    end

    subgraph 平台["🏛️ Skillet 平台（中心）"]
        BUILDER["① 编排器<br/>造 Skill"]
        MARKET["② 市场<br/>找 Skill"]
        VERSION["③ 版本管理<br/>升级/回滚"]
        PERM["④ 权限治理"]
        DASH["⑤ 监控面板"]
        STORE[("💾 Skill 仓库<br/>(OCI Registry)")]
    end

    subgraph 运行["⚡ 运行层（分散、离线可跑）"]
        CLAUDE["Claude Code"]
        AGENT["企业 Agent"]
        CRON["定时任务"]
        MCP["MCP Server"]
        LAMBDA["Serverless"]
    end

    BIZ --> BUILDER
    DEV --> BUILDER
    ADMIN --> PERM
    BUILDER --> STORE
    STORE --> MARKET
    VERSION --> STORE

    STORE -.下载.-> CLAUDE
    STORE -.下载.-> AGENT
    STORE -.下载.-> CRON
    STORE -.下载.-> MCP
    STORE -.下载.-> LAMBDA

    CLAUDE -.仅元数据回传.-> DASH
    AGENT -.仅元数据回传.-> DASH
    CRON -.仅元数据回传.-> DASH

    style 平台 fill:#1e3a8a,stroke:#60a5fa,color:#fff
    style 运行 fill:#065f46,stroke:#34d399,color:#fff
    style STORE fill:#713f12,stroke:#facc15,color:#fff
```

**两件重要的事**：

1. **平台很重**：造、管、看，都在这里
2. **运行很轻**：只下载 + 本地跑，不依赖平台在线

---

## 6. Skill 包规范

Skill 包（类比 Docker Image / npm package）：

```
my-skill-1.2.3.skt/     (tar + zstd 压缩)
├── skillet.yaml          # 元数据（name/version/author/deps）
├── manifest.json         # 能力声明（输入/输出 schema、权限）
├── handler/              # 执行代码
│   ├── index.ts
│   ├── steps/
│   └── package.json
├── prompts/              # Prompt 模板（hash 锁定）
├── tools/                # MCP 工具白名单
├── policies/             # 谁能调、何时调
├── sbom.json             # 依赖物料清单
├── signature.sig         # 签名（Cosign）
└── SKILL.md              # 人和 LLM 都能读
```

### 4 个关键属性

| 属性 | 含义 | 效果 |
|---|---|---|
| 🔒 **自包含** | 跑起来不依赖中心服务 | 离线可用 |
| ✍️ **可签名** | 只能跑签过名的 Skill | 防篡改 |
| 📜 **可审计** | SBOM 记录用了什么 | 合规 |
| 🏷️ **版本锁定** | prompt/model/deps 都 hash | 结果可复现 |

---

## 7. 平台五大能力

```mermaid
mindmap
  root((Skillet 平台))
    ①编排器 造
      对话式<br/>业务同事
      拖拽式<br/>运营/产品
      代码式<br/>开发者
    ②市场 找
      搜索/分类
      热度/评分
      私有/部门可见
    ③版本管理 升
      Semver 版本号
      灰度发布
      一键回滚
      多版本并存
    ④权限治理 管
      RBAC 角色
      发布审批
      审计日志
      Skill 可见性
    ⑤监控面板 看
      使用次数
      错误率
      成本归因
      耗时分布
```

### ① 编排器 · "乐高积木"

**三种姿势覆盖不同人群**：

| 姿势 | 适合谁 | 产物 |
|---|---|---|
| 📝 对话式 | 业务同事 | "帮我做个自动审批请假的流程" |
| 🧩 拖拽式 | 运营 / 产品 | 可视化节点图 |
| 💻 代码式 | 开发者 | `.ts` / `.py` 源码 |

**背后**：不管哪种姿势，都被编译成同一份**统一蓝图**（IR），再打包成 Skill 包。

```mermaid
graph LR
    A["对话式"] --> IR["统一蓝图 IR"]
    B["拖拽式"] --> IR
    C["代码式"] --> IR
    IR --> PKG["Skill 包 (.skt)"]

    style IR fill:#713f12,stroke:#facc15,color:#fff
    style PKG fill:#065f46,stroke:#34d399,color:#fff
```

---

### ② 市场 · "淘宝搜索"

| 功能 | 类比 |
|---|---|
| 🔍 关键词搜索 | 淘宝 |
| 🏷️ 分类浏览 | App Store |
| ⭐ 评分 / 评论 | 大众点评 |
| 📈 热度排行 | 周榜/月榜 |
| 👤 作者主页 | 团队发布的所有 Skill |
| 🏢 私有 / 部门可见 | 内部可见性 |

---

### ③ 版本管理 · "App Store 的更新"

```mermaid
graph LR
    V1["v1.0"] --> V2["v1.1"] --> V3["v2.0"]
    V3 -.出问题.-> RB["一键回滚到 v1.1"]
    V2 -.灰度 10%.-> G["部分用户先试"]

    style V3 fill:#7c2d12,stroke:#fb923c,color:#fff
    style RB fill:#065f46,stroke:#34d399,color:#fff
```

必备能力：Semver、发布历史、一键回滚、灰度、多版本并存。

---

### ④ 权限治理 · "公司门禁 + 出入记录"

**角色**：

| 角色 | 能干啥 |
|---|---|
| 管理员 | 所有事 |
| Skill 负责人 | 改自己的 Skill |
| 开发者 | 造新 Skill |
| 普通员工 | 只能用 |

**其他必备**：
- 📝 发布审批流
- 👀 可见性控制（部门 / 白名单）
- 🚫 黑名单拦截
- 📋 完整审计日志

---

### ⑤ 监控面板 · "阿里云控制台"

```mermaid
graph TB
    DASH["监控面板"] --> U["📊 使用统计"]
    DASH --> E["⚠️ 错误率"]
    DASH --> C["💰 成本"]
    DASH --> T["⏱️ 耗时"]
    DASH --> A["🔍 审计轨迹"]

    style DASH fill:#1e3a8a,stroke:#60a5fa,color:#fff
```

---

## 8. 和 Refly 的对比

| 维度 | Refly | Skillet |
|---|---|---|
| Skill 本质 | markdown + 远程 workflowId | **独立可执行包** |
| 执行位置 | 中心必需 | **完全本地** |
| 离线运行 | ❌ | ✅ |
| 数据主权 | 数据过中心 | **数据不出企业** |
| 中心可用性 | = 业务可用性 | 与业务解耦 |
| 多端一致性 | 靠"符号链接" | 靠**同一个包** |
| 暂停/恢复 | 未实现 | **Durable 原生** |
| 签名 / SBOM | 无 | **标配** |
| 审计 | 弱 | **完整** |
| 策略控制 | 无 | **OPA / Cedar** |
| 版本化 | Git commit | **Semver + OCI tag** |
| Team / RBAC | ❌ | ✅ |

**一句话总结**：Refly 走的是"云服务"路线，Skillet 走的是"基础设施"路线。

---

## 9. 典型使用场景

### 场景 A：业务同事造 Skill（一天生活）

```mermaid
sequenceDiagram
    participant 小张 as 小张<br/>(业务)
    participant 平台 as Skillet
    participant 老王 as 老王<br/>(leader)
    participant 全员 as 全员

    小张->>平台: 09:00 对话式造"自动写周报"Skill
    平台->>平台: 生成 Skill 包 v0.1（草稿）
    小张->>平台: 09:30 市场里测试，通过
    小张->>平台: 10:00 申请发布
    平台->>老王: 通知："小张想发新 skill"
    老王->>平台: 10:30 审批通过
    平台->>平台: 打包 v1.0、签名、上架
    全员->>平台: 11:00 搜到并下载
    全员->>全员: 14:00 开始使用
    平台-->>小张: 17:00 面板：今日 80 次调用<br/>失败率 2%，平均 3s
    小张->>平台: 18:00 改完发 v1.0.1，灰度 10%
```

### 场景 B：金融客户合规部署

需求：**数据不出内网**、**中心挂不影响生产**、**所有调用可审计**。

```mermaid
graph LR
    BANK["银行内网"] --> LR["Skillet Registry<br/>(私有部署)"]
    LR --> LOCAL["本地 Agent<br/>拉取 + 签名校验"]
    LOCAL --> BIZ["跑业务"]
    BIZ -.加密元数据.-> AUDIT["审计系统"]

    style BANK fill:#7c2d12,stroke:#fb923c,color:#fff
    style LOCAL fill:#065f46,stroke:#34d399,color:#fff
```

### 场景 C：同一个 Skill 多端复用

一个 "周报生成" Skill，同时被：
- ✅ Claude Code 调用
- ✅ 企业内部 Agent 调用
- ✅ 飞书机器人调用
- ✅ 定时任务调用

**全部下载同一个 `.skt` 包，本地跑，体验一致**。

---

## 10. MVP 落地路线

```mermaid
gantt
    title Skillet 开发路线
    dateFormat  YYYY-MM-DD
    section Phase 1 · MVP
    Skill 包格式 + 签名         :a1, 2026-05-01, 30d
    Runtime SDK（TS）           :a2, after a1, 30d
    基础 Registry               :a3, after a1, 25d
    section Phase 2 · 核心
    DSL + Compiler              :b1, after a2, 45d
    Durable 执行 + 暂停/恢复     :b2, after a2, 45d
    Python SDK                  :b3, after a3, 30d
    section Phase 3 · 治理
    RBAC + Team                 :c1, after b1, 30d
    策略引擎（OPA）              :c2, after b1, 30d
    SBOM + 漏洞扫描             :c3, after b2, 25d
    section Phase 4 · 生态
    Studio UI                   :d1, after c1, 45d
    MCP / Claude 导出            :d2, after c2, 30d
    Marketplace                 :d3, after c3, 45d
```

### Phase 1 交付物（4 周可完成）

- ✅ `skillet.yaml` 规范
- ✅ `skillet` CLI：`build` / `run` / `push` / `pull`
- ✅ TS Runtime SDK：10 行代码能嵌入
- ✅ 基于 Harbor 的 Registry
- ✅ 一个示例 Skill 跑通完整链路

### 关键里程碑

| 里程碑 | 验收标准 |
|---|---|
| M1 · 独立可跑 | Skill 包下载后，断网也能跑 |
| M2 · 多端嵌入 | 同一个包在 Claude Code / 自研 Agent / K8s Job 都能跑 |
| M3 · 治理可用 | 能设发布审批、角色权限、审计日志 |
| M4 · 生态开放 | MCP Server 一键导出、Marketplace 上线 |

---

## 11. 风险与权衡

| 风险 | 严重度 | 对策 |
|---|---|---|
| 冷启动慢（拉包 + 初始化） | 🟡 中 | 预热缓存 + 常驻进程池 |
| 本地执行难调试 | 🟡 中 | OTLP 贯穿 + Dev Mode |
| 版本碎片化 | 🟠 高 | 强制"弃用通知"机制 |
| 多语言 Runtime 维护成本 | 🟠 高 | 早期只做 TS + Python |
| 签名 / 策略链路复杂 | 🟡 中 | 默认关，企业版开 |
| 冷启动缺网络效应 | 🔴 高 | 官方做 10 个标杆 Skill 铺货 |
| 与 Refly / Dify 竞争 | 🟡 中 | 差异化在"独立运行"，不硬拼编排 |

---

## 12. 备选名字

最终名字如果不选 Skillet，备选如下：

| 名字 | 含义 | Slogan 建议 |
|---|---|---|
| **Cartridge** | 卡带/弹药筒，可插拔独立单元 | `Plug in. Power on.` |
| **Forge** | 铸造厂，打造工具 | `Forge agents that last.` |
| **Ingot** | 金属锭，可流通单元 | `Skills, smelted.` |
| **Anvil** | 铁砧，锻造底座 | `Where skills are made.` |

---

## 附：五个动词的闭环图

```mermaid
graph LR
    M1["造<br/>Build"] --> M2["管<br/>Govern"] --> M3["分发<br/>Distribute"] --> M4["跑<br/>Run"] --> M5["看<br/>Observe"]
    M5 -.反馈优化.-> M1

    style M1 fill:#065f46,stroke:#34d399,color:#fff
    style M2 fill:#1e3a8a,stroke:#60a5fa,color:#fff
    style M3 fill:#713f12,stroke:#facc15,color:#fff
    style M4 fill:#7c2d12,stroke:#fb923c,color:#fff
    style M5 fill:#1e3a8a,stroke:#60a5fa,color:#fff
```

**Skillet 做前四个，跑在任何地方，看数据回流。**

---

## 文档状态

- **版本**：v0.1（初稿）
- **日期**：2026-04-24
- **作者**：设计讨论整理
- **状态**：🟡 待评审

---

> **核心记住一句话：**  
> Skill 是"安装包"，不是"遥控器"。平台负责造，别绑架跑。
