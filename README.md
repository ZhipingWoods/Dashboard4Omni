# OmniBoard · 全模态模型评测看板

把 **8 个全模态评测榜单**收进同一块屏幕：同一处对比排名、查看分项指标、比较模型能力形状，并直接跳到每个模型的权重、代码与数据入口。

纯静态站点（零前端依赖、零构建步骤），数据由脚本从官方上游自动同步：GitHub Actions **每 6 小时**抓取一次、有差异即提交并自动重新部署到 GitHub Pages；打开着的页面每 5 分钟检查一次 `data/manifest.json`，有新数据会提示一键刷新（后台标签页则静默更新）。

![首屏](docs/preview-desktop.png)
![总览](docs/preview-overview.png)

---

## 榜单

| # | 榜单 | 方向 | 主指标 | 数据来源 | 同步方式 |
|---|---|---|---|---|---|
| 01 | **Daily-Omni** | 全模态理解（音视频时序对齐） | Avg accuracy (%) | [项目主页](https://lliar-liar.github.io/Daily-Omni/) | HTML 表格（6 张） |
| 02 | **TimeLens-Bench** | 视频时序定位（VTG） | 12 项指标均值 | [项目主页](https://timelens-arc-lab.github.io/) | 页面内嵌常量 |
| 03 | **MMAU** | 音频理解与推理 | Avg / Test (%) | [项目主页](https://mmaubench.github.io/) | 官方 JSON |
| 04 | **EmbSpatial-Bench** | 具身空间理解 | Accuracy (%) | [论文 Table 2](https://arxiv.org/abs/2406.05756) | 论文表格 |
| 05 | **WorldSense** | 真实世界音视频理解 | 8 领域平均 (%) | [项目主页](https://jaaackhongggg.github.io/WorldSense/) | HTML 表格 |
| 06 | **OmniBench** | 图文音三模态理解 | Overall (%) | [项目主页](https://m-a-p.ai/OmniBench/) | 官方 JSON（4 种模态条件） |
| 07 | **MMAU-Pro** | 音频通用智能 | Average (%) | [项目主页](https://sonalkum.github.io/mmau-pro/) | 官方 JSON |
| 08 | **OmniVideoBench** | 长视频音视频理解 | Overall (%) | [项目主页](https://omnivideobench.github.io/omnivideobench_home/) | 官方 JSON（时长分档） |

> 当前快照：**8 个榜单 · 236 条成绩 · 170 条模型记录（合并别名后 151 张卡片）· 298 个已验证链接**（约 200 个唯一 URL）。
> 分数、条目、口径全部来自各基准官方发布，本项目不产生任何评测数字，只做搬运、归一化与展示。

## 页面结构

| 区块 | 内容 |
|---|---|
| 首屏 | 衬线大标题 + 三张浮动 artifact（Top 3 表 / 统计卡 / 八色折线） |
| **01 总览** | 8 张浮动卡片：径向环（榜首分数）+ 名次→分数曲线 + 领先差 + **前三名列表** + 模态图示 |
| — | 哑铃图：同一批模型在「视觉+音频 / 仅视觉 / 仅音频」三种条件下的得分落差 |
| **02 榜单** | 默认**横向渐变条形榜**；右侧分析轨道含名次曲线、分数直方图、开源/闭源环形图 |
| — | 可切「表格」看全部分项指标；表头可排序、行可展开（展开里有该模型的**雷达图**与入口链接） |
| **03 模型** | 洞察块（模型数 / 跨榜数 / 机构数）+ **14×8 覆盖点阵矩阵**（悬停浮起、点击筛出该模型） |
| — | 索引行：模型 · **机构** · 上榜徽章 · 入口；**每页 20 条共 8 页** |
| **04 方法** | 三张说明卡 + 桃色口径卡 + **8 张上游来源卡片**（采集类型图示 / 自动或静态 / 三项事实 / 上游链接） |

## 特性

- **中英双语**：默认英文，导航栏一键切换中文（记住选择，也可用 `?lang=zh` / `?lang=en` 直达）。中文统一存放在 `*_zh` 字段与 `app.js` 的 `STR` 表里。
- **图表优先**：条形、环形、雷达、哑铃、直方图、点阵矩阵、径向环、无轴曲线共 8 种图，全部手写 SVG，零图表库。
- **分榜单多视图**：Daily-Omni 的 6 张模态消融表、OmniBench 的 4 种输入条件可切换。
- **动效克制**：数字滚动、条形从零生长、区块入场、榜单切换交叉过渡、首屏折线自绘；全部受 `prefers-reduced-motion` 约束。
- **可访问性**：表头是 `<button>` + `aria-sort`，行展开是 `<button>`，焦点环 2px；正文对比度 ≥4.5:1（`--ink-2` 在 8 种浅底上实测 5.69–6.11:1）。
- **数据可复现**：`npm run sync -- --check` 在 CI 中做漂移检测；所有出站链接逐个校验。

## 快速开始

```bash
npm run serve            # → http://localhost:4173
npm run sync             # 从官方上游重抓全部榜单（--fresh 绕过 HTTP 缓存）
npm run sync -- --check  # 只检查上游是否变化（退出码 1 = 有漂移）
npm run models:enrich    # 刷新模型链接注册表（HF / ModelScope / arXiv）
npm run links:verify     # 校验全部出站链接（--fix 可剔除失效项）
```

> 直接双击 `index.html` 不行：浏览器会以 `file://` 拦截 `fetch()`。用 `npm run serve` 或任意静态服务器。

## 数据流

```
官方上游（HTML / 内嵌 JS / JSON / 论文表格）
        │  scripts/adapters/*.mjs      每个榜单一个适配器 → 统一 schema
        ▼
data/benchmarks/*.json                  排序、排名、口径标注（提交入库）
        │  scripts/enrich-models.mjs     名称 → 官方仓库检索 + 存在性校验
        ▼
data/models.json                         模型注册表：机构、参数量、入口链接
        │  assets/js/app.js + charts.js  浏览器端渲染（无框架）
        ▼
index.html                              静态站点 → GitHub Pages
```

### 榜单 JSON schema

```jsonc
{
  "id": "daily-omni",
  "name": "Daily-Omni",
  "primaryMetric": { "key": "avg", "label": "Avg accuracy", "unit": "%" },
  "sources": [{ "type": "leaderboard", "label": "Official leaderboard", "label_zh": "官方榜单", "url": "..." }],
  "freshness": { "level": "lagging", "note": "..." },     // 可选：标注更新滞后
  "views": [{                                              // 一个榜单可有多张表
    "id": "omni-av", "label": "Omni · visual + audio", "label_zh": "全模态 · 视觉 + 音频", "digits": 2, "primary": "avg",
    "columns": [{ "key": "avg", "label": "Avg", "short": "Avg", "group": "Overall", "group_zh": "总分", "primary": true }],
    "rows": [{ "id": "abot-omni-preview", "name": "…", "access": "closed",
               "values": { "avg": 88.39 }, "rank": 1, "baseline": false }]
  }]
}
```

## 目录结构

```
.
├── index.html                 站点外壳
├── assets/
│   ├── css/tokens.css         设计令牌（颜色 / 字阶 / 间距 / 圆角 / 投影）
│   ├── css/app.css            全部组件样式
│   ├── js/charts.js           手写 SVG 图表库（条形/环形/雷达/哑铃/直方图/点阵/环/曲线）
│   └── js/app.js              数据加载 + 渲染 + 交互
├── data/
│   ├── benchmarks/*.json      8 个榜单的归一化快照
│   ├── manifest.json          索引（首屏与总览直接读它）
│   └── models.json            模型注册表（170 条，含机构与入口）
├── scripts/
│   ├── sync.mjs               同步入口（--fresh / --check）
│   ├── adapters/*.mjs         8 个榜单适配器
│   ├── lib/                   http（带重试与磁盘缓存）/ html / normalize
│   ├── enrich-models.mjs      模型入口检索与校验
│   ├── model-overrides.mjs    人工钉住的模型链接（覆盖自动结果）
│   ├── verify-links.mjs       全量出站链接校验
│   ├── serve.mjs              本地静态服务器
│   ├── shot.mjs / probe.mjs   视觉 QA 工具（截图 / 页面内取值，仅开发用）
├── docs/preview-*.png         各区块预览图
├── experiments/astryx-preview/  评估用的 Astryx 试做，**未接入站点**（见其 README）
├── .github/workflows/         pages.yml（部署）+ sync.yml（每 6 小时同步，完成后触发部署）
├── docs/
│   ├── DATA.md                数据字典（榜单 JSON 与模型注册表逐字段）
│   ├── ADAPTERS.md            适配器编写指南（新增榜单的完整步骤）
│   ├── TOOLING.md             工具手册（截图 / 探针 / 链接校验 / 视觉 QA 流程）
│   └── preview-*.png          各区块预览图
├── DESIGN.md                  设计决策记录
├── CONTRIBUTING.md            贡献指南
├── CHANGELOG.md               变更日志
├── AGENTS.md                  给 AI 代理的项目约束
└── README.md
```

## 文档索引

| 文档 | 读它来了解 |
|---|---|
| [README.md](README.md) | 项目是什么、怎么跑、怎么部署 |
| [DESIGN.md](DESIGN.md) | 视觉体系、构件规则、每轮设计决策与取舍 |
| [docs/DATA.md](docs/DATA.md) | 两类数据产物的逐字段说明、排序与排名规则 |
| [docs/ADAPTERS.md](docs/ADAPTERS.md) | 如何新增一个榜单（含完整示例与常见坑） |
| [docs/TOOLING.md](docs/TOOLING.md) | 截图、探针、链接校验、推荐的视觉修改流程 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 三种最快的贡献路径、提交规范、PR 检查单 |
| [CHANGELOG.md](CHANGELOG.md) | 每个版本改了什么、为什么移除某些东西 |
| [AGENTS.md](AGENTS.md) | 给 AI 编码代理的硬约束与自检清单 |

## 部署到 GitHub Pages

1. 推送仓库（默认分支 `main`）。
2. **Settings → Pages → Source** 选择 **GitHub Actions**。
3. `pages.yml` 自动发布；之后每次 `sync.yml` 提交数据都会触发重新部署。

站点全部使用相对路径，项目页与用户页都能工作；导航栏「源码」按钮会自动识别 GitHub Pages 域名。

## 数据口径与免责

- **不做跨榜综合分**：各基准任务与难度差异极大，加权平均没有意义；只提供同榜排名与上榜数量。
- **精度与官方一致**，不补零、不四舍五入。
- **基线行保留**（随机猜测、人类上界）并置于表尾，绝不参与坐标轴或条形缩放。
- **更新滞后会明示**：MMAU、EmbSpatial-Bench 的官方数据更新较慢，卡片上标为「静态快照」并说明原因。
- 分数版权归各基准作者所有；模型名称与商标归各机构所有。若上游要求下线某条目，提 issue 即可。

## 贡献

- **数据错误**：请附上游链接与截图；我们改适配器，不手改 JSON。
- **新增榜单**：在 `scripts/adapters/` 加一个导出 `meta` 与 `run()` 的模块，注册进 `scripts/sync.mjs` 的 `ADAPTERS`；前端自动适配（顺序取 manifest 的 `index`）。
- **修正模型链接**：在 `scripts/model-overrides.mjs` 钉住正确仓库，再跑 `npm run models:enrich && npm run links:verify`。

## English

**OmniBoard** is a static dashboard for eight public omni-modal leaderboards (Daily-Omni, TimeLens-Bench, MMAU, EmbSpatial-Bench, WorldSense, OmniBench, MMAU-Pro, OmniVideoBench). It renders ranked bar charts, a licence donut, a capability radar, a dumbbell comparison, a score histogram and a model × board coverage matrix — all hand-written SVG, no chart library, no build step.

`npm run sync` re-fetches each upstream (HTML tables, an inline JS constant, official JSON endpoints and one paper table) into normalised JSON; a scheduled GitHub Action runs every 6 hours, commits any diff and redeploys Pages; open pages poll the manifest every 5 minutes and offer a one-click refresh. All 298 outbound references (~200 unique URLs) are HTTP-checked in CI.

## License

Code: [MIT](LICENSE). Leaderboard data: property of the respective benchmark authors.
