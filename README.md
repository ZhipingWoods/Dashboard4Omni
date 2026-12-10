# OmniBoard · 全模态模型评测看板

把 **8 个全模态评测榜单**收进同一块屏幕：在同一处对比排名、查看分项指标，并直接跳到每个模型的权重、代码与数据集入口。

纯静态站点（零前端依赖、零构建步骤），数据由脚本从官方上游自动同步，每周由 GitHub Actions 提交差异并部署到 GitHub Pages。

![看板截图](docs/preview-desktop.png)

---

## 榜单

| # | 榜单 | 方向 | 主指标 | 数据来源 | 更新方式 |
|---|---|---|---|---|---|
| 01 | **Daily-Omni** | 全模态理解（音视频时序对齐） | Avg accuracy (%) | [项目主页](https://lliar-liar.github.io/Daily-Omni/) | 解析页面内 6 张 HTML 表格 |
| 02 | **TimeLens-Bench** | 视频时序定位（VTG） | 12 项指标均值 | [项目主页](https://timelens-arc-lab.github.io/) | 读取页面内嵌 `leaderboardData` |
| 03 | **MMAU** | 音频理解与推理 | Avg / Test (%) | [项目主页](https://mmaubench.github.io/) | 直接读取官方 JSON |
| 04 | **EmbSpatial-Bench** | 具身空间理解 | Accuracy (%) | [论文 Table 2](https://arxiv.org/abs/2406.05756) | 解析论文 HTML 表格（该基准无在线榜单） |
| 05 | **WorldSense** | 真实世界音视频理解 | 8 领域平均 (%) | [项目主页](https://jaaackhongggg.github.io/WorldSense/) | 解析官方 Leaderboard 表格 |
| 06 | **OmniBench** | 图文音三模态理解 | Overall (%) | [项目主页](https://m-a-p.ai/OmniBench/) | 官方 `leaderboard_data.json`（4 种模态条件） |
| 07 | **MMAU-Pro** | 音频通用智能 | Average (%) | [项目主页](https://sonalkum.github.io/mmau-pro/) | 官方 `results.json` |
| 08 | **OmniVideoBench** | 长视频音视频理解 | Overall (%) | [项目主页](https://omnivideobench.github.io/omnivideobench_home/) | 官方 `leaderboard.json`（按时长分档） |

每个榜单的**分数、条目、口径全部来自其官方发布**，本项目不产生任何评测数字，只做搬运、归一化与展示。

## 特性

- **四榜统一视图**：概览卡片 → 榜单表格 → 模型库，三级信息密度。
- **分榜单多视图**：Daily-Omni 的 6 张模态消融表、OmniBench 的 4 种输入条件可切换查看，直接读出「加回一种模态涨了多少」。
- **表格可交互**：按任意指标列排序、按开源/闭源筛选、按名称搜索、点击行展开完整指标。
- **模型库卡片**：每个模型给出去重后的 HuggingFace / ModelScope / GitHub / arXiv / 官方主页入口，并标注它在哪些榜单上出现过及其名次。
- **链接可访问性校验**：所有入口在写入前逐个做 HTTP 校验，404 不会被渲染。
- **明暗双主题**、键盘可达、`prefers-reduced-motion` 友好、375px 宽度无横向滚动。
- **数据可复现**：`npm run sync` 任意时刻重跑，输出与仓库快照逐字节可比对（`npm run sync:check` 在 CI 中作为漂移检测）。

## 快速开始

```bash
# 1. 本地预览（零依赖，仅需 Node ≥ 18）
npm run serve            # → http://localhost:4173

# 2. 从官方上游重新抓取全部榜单
npm run sync             # 加 --fresh 可绕过本地 HTTP 缓存
npm run sync -- --check  # 只检查上游是否有变化（CI 用，退出码 1 表示有漂移）

# 3. 刷新模型链接注册表（HuggingFace / ModelScope / arXiv）
npm run models:enrich
npm run links:verify     # 校验所有出站链接，--fix 可自动剔除失效项
```

> 直接双击 `index.html` 打开是不行的：浏览器会以 `file://` 协议拦截 `fetch()`。请用 `npm run serve` 或任意静态服务器。

## 数据流

```
官方上游 (HTML / 内嵌 JS / JSON)
        │  scripts/adapters/*.mjs        每个榜单一个适配器，输出统一 schema
        ▼
data/benchmarks/*.json                  8 个榜单：排序、排名、口径标注（提交入库）
        │  scripts/enrich-models.mjs     名称 → 官方仓库检索 + 存在性校验
        ▼
data/models.json                         模型注册表：机构、参数量、入口链接
        │  assets/js/app.js              浏览器端渲染（无框架）
        ▼
index.html                               静态站点 → GitHub Pages
```

归一化后的榜单 schema：

```jsonc
{
  "id": "daily-omni",
  "name": "Daily-Omni",
  "primaryMetric": { "key": "avg", "label": "Avg accuracy", "unit": "%" },
  "sources": [{ "type": "leaderboard", "label": "官方榜单", "url": "..." }],
  "freshness": { "level": "lagging", "note": "..." },   // 可选：标注更新滞后
  "views": [{
    "id": "omni-av", "label": "全模态 · 视觉 + 音频", "digits": 2, "primary": "avg",
    "columns": [{ "key": "avg", "label": "Avg", "short": "Avg", "group": "总分", "primary": true }],
    "rows": [{ "id": "abot-omni-preview-agentic-framework", "name": "…", "access": "closed",
               "values": { "avg": 88.39 }, "rank": 1, "baseline": false }]
  }]
}
```

## 目录结构

```
.
├── index.html                 站点外壳（语义结构 + 图标 sprite）
├── assets/
│   ├── css/tokens.css         设计令牌（明暗双主题的语义变量）
│   ├── css/app.css            组件与布局
│   └── js/app.js              数据加载 + 渲染 + 交互（无框架）
├── data/
│   ├── benchmarks/*.json      八个榜单的归一化快照
│   ├── manifest.json          索引（首屏概览直接读它）
│   └── models.json            模型注册表（170 个条目，含机构与 4 类入口）
├── scripts/
│   ├── sync.mjs               同步入口（--fresh / --check）
│   ├── adapters/*.mjs         各榜单适配器
│   ├── enrich-models.mjs      模型入口检索与校验
│   ├── model-overrides.mjs    人工钉住的模型链接（覆盖自动结果）
│   ├── verify-links.mjs       全量出站链接校验
│   └── serve.mjs              本地静态服务器
├── .github/workflows/
│   ├── pages.yml              推送到 main 即部署 Pages
│   └── sync.yml               每周一自动同步 + 校验 + 提交
├── DESIGN.md                  设计决策记录
└── README.md
```

## 部署到 GitHub Pages

1. 新建仓库并推送本目录（默认分支 `main`）。
2. 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 推送后 `pages.yml` 会自动构建并发布；之后每次 `sync.yml` 提交数据，都会触发一次重新部署。

站点全部使用相对路径，因此项目页（`https://<user>.github.io/<repo>/`）与用户页（`https://<user>.github.io/`）都能直接工作。导航栏的「源码」按钮会自动识别 GitHub Pages 域名并指向对应仓库；其它环境下回退到 `assets/js/app.js` 顶部的 `SITE_REPO` 常量。

## 数据口径与免责

- **不做跨榜综合分**。不同基准的任务、口径、模型覆盖差异极大，把四个分数加权平均没有意义。看板只提供「同榜内排名」与「上榜数量」。
- **精度与官方一致**，不做额外的四舍五入或补零。
- **基线行保留**：随机猜测、人类上界等作为参考行置于表尾，避免读者误读分数的绝对含义。
- **更新滞后会明示**：MMAU 与 EmbSpatial-Bench 的官方数据更新较慢/已停更，表格上方会显示「更新滞后」标记与原因。
- 分数版权归各基准作者所有；模型名称与商标归各机构所有。本看板仅做汇总展示，若上游要求下线某条目，提 issue 即可。

## 贡献

- **发现数据错误**：请附上上游链接与截图，我们会修正适配器而不是手改 JSON。
- **新增榜单**：在 `scripts/adapters/` 新增一个适配器，导出 `meta` 与 `run()`，然后在 `scripts/sync.mjs` 的 `ADAPTERS` 数组里注册即可，前端无需改动。
- **修正模型链接**：在 `scripts/model-overrides.mjs` 中钉住正确的仓库，再跑 `npm run models:enrich && npm run links:verify`。

## English

**OmniBoard** is a static dashboard that aggregates four public omni-modal leaderboards — Daily-Omni, TimeLens-Bench, MMAU and EmbSpatial-Bench — with per-benchmark tables, modality ablations, and model cards linking to verified HuggingFace / ModelScope / GitHub / arXiv pages.

Everything is plain HTML/CSS/JS with no build step. `npm run sync` re-fetches each upstream (HTML tables, an inline JS constant, an official JSON, and a paper table respectively) into normalized JSON; a scheduled GitHub Action commits the diff weekly and redeploys GitHub Pages. All 310+ outbound links are HTTP-verified in CI.

```bash
npm run serve     # http://localhost:4173
npm run sync      # refresh the four benchmark snapshots
```

## License

Code: [MIT](LICENSE). Leaderboard data: property of the respective benchmark authors.
