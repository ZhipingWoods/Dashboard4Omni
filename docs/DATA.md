# 数据字典

本文件描述仓库里两类生成产物的**逐字段**含义：`data/benchmarks/*.json`（榜单快照）与 `data/models.json`（模型注册表）。

> 这两类文件都由脚本生成。**不要手改**——改 `scripts/adapters/*` 或 `scripts/model-overrides.mjs` 后重跑同步。

## 1. 榜单快照 `data/benchmarks/<id>.json`

每个榜单一个文件，文件名等于 `id`。由 `scripts/sync.mjs` 写入，`data/manifest.json` 里保留一份索引。

### 顶层字段

| 字段 | 类型 | 必有 | 说明 |
|---|---|---|---|
| `id` | string | ✓ | 榜单唯一标识（slug），与适配器 `meta.id` 一致 |
| `index` | number | ✓ | 展示序号 1–8，决定 manifest 里的顺序 |
| `name` | string | ✓ | 英文名，如 `Daily-Omni` |
| `category` / `category_zh` | string | ✓ | 短分类标签，如 `Omni-modal understanding` / `全模态理解`，用于卡片右上角 |
| `domain` | string | ✓ | 领域全称，显示在来源卡片 |
| `tagline` / `tagline_zh` | string | ✓ | 一句话定位 |
| `description` / `description_zh` | string | ✓ | 两句话介绍；前端只取第一句，见 `app.js` 的 `firstSentence()` |
| `sources` | array | ✓ | 来源链接，见下表 |
| `upstream` | object | ✓ | 抓取目标，见下表 |
| `notes` / `notes_zh` | string[] | — | 口径备注，渲染在面板脚注 |
| `freshness` | object | — | 更新滞后标注，见下表 |
| `primaryMetric` | object | ✓ | `{ key, label, unit }`，主指标 |
| `views` | array | ✓ | 一张或多张表，见下节 |
| `asOf` | string | ✓ | 数据日期（`YYYY-MM-DD`），由 sync 写入 |
| `syncedAt` | string | ✓ | 同步时刻（ISO 8601），由 sync 写入 |

> **双语约定**：英文是默认字段，页面默认显示英文；中文放在同名加 `_zh` 后缀的字段里（`category` / `category_zh`、`tagline` / `tagline_zh`、`description` / `description_zh`、`notes` / `notes_zh`，以及 `sources[].label_zh`、`upstream.note_zh`、`freshness.note_zh`、`views[].label_zh` / `subtitle_zh`、`columns[].label_zh` / `short_zh` / `group_zh`、模型注册表的 `org_zh` / `note_zh`）。英文本身就是英文时（如 `Speech`、`R1@0.3`）不必写 `_zh`，前端会回退到英文字段。


### `sources[]`

| `type` | 含义 | 前端位置 |
|---|---|---|
| `homepage` | 项目主页 | 面板右上、来源卡片链接 |
| `leaderboard` | 官方榜单锚点 | 同上，优先用作来源卡片链接 |
| `paper` | 论文（arXiv） | 面板右上 |
| `code` | 代码仓库 | 面板右上 |
| `dataset` | 数据集 | 面板右上 |

字段：`{ type, label, url }`。`label` 是给人看的短名（如 `arXiv 2505.17862`）。

### `upstream`

| 字段 | 说明 |
|---|---|
| `url` | 实际抓取的地址（可能是页面、JSON 端点或论文 HTML） |
| `adapter` | 适配器文件名（去 `.mjs`），用于来源卡片显示采集方式 |
| `note` | 可选，抓取策略说明 |
| `static` | 可选、布尔。`true` 表示上游没有在线榜单（如 EmbSpatial 取自论文表格），前端标为「静态快照」 |

### `freshness`

上游更新缓慢时用它在页面上明示，避免读者误以为数据是最新的。

```jsonc
{ "level": "lagging", "note": "官方榜单更新较慢，最新条目为 2024–2025 初的模型" }
```

`level` 目前取 `lagging`（滞后）或 `static`（已停更）。**存在 `freshness` 即视为非自动同步**，
来源卡片会显示「静态快照」而不是「自动同步」。

### `views[]`

一个榜单可以有多个视图（如 Daily-Omni 的 6 张模态消融表、OmniBench 的 4 种输入条件）。

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 视图 slug，出现在 URL `#bench=<id>&view=<view>` |
| `label` | string | 中文标签，显示在视图切换条 |
| `subtitle` | string | 副标题（当前未渲染，保留） |
| `digits` | number | 小数位，如 `2` 表示 `88.39` |
| `primary` | string | 主指标列的 `key`；排序、条形、环形、曲线都用它 |
| `columns` | array | 列定义，见下 |
| `rows` | array | 数据行，见下 |
| `sortKey` | string | 由 sync 写入，记录实际排序用的列 |

#### `columns[]`

| 字段 | 说明 |
|---|---|
| `key` | 列标识，与 `row.values` 的键对应 |
| `label` | 完整名（表头 `title`、展开面板、雷达轴） |
| `short` | 表头短名（空间紧张时用） |
| `group` | 分组名；相邻同组列在表头合并成一格 |
| `primary` | 可选、布尔。主指标列会加粗、显示 meter、参与图表 |

#### `rows[]`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 模型 slug，用于关联 `models.json` |
| `name` | string | 展示名，保留上游原始写法 |
| `access` | `"open"` \| `"closed"` \| `null` | 授权状态；`null` 表示上游没标，前端不显示徽章 |
| `values` | object | `{ <column.key>: number \| null }` |
| `rank` | number | 官方榜位。**缺主指标分数的行不会有 rank**（sync 只给有分数的行编号） |
| `baseline` | boolean | 可选。`true` 表示人类/随机基线行 |
| `extra` | object | 可选。榜单自有字段，见下 |

`extra` 的已知键（前端会按这些键渲染「榜单标注」）：

| 键 | 含义 | 用到的榜单 |
|---|---|---|
| `affiliation` | 机构名（上游直接写在模型名后） | WorldSense、OmniVideoBench |
| `params` | 参数量 | 多数 |
| `modality` | 输入模态，如 `A+V` / `V` / `A` | WorldSense |
| `kind` | 模型类型（OLM / VLM+ALM 组合） | OmniBench |
| `date` | 上游标注的发布日期 | OmniBench |
| `frames` | 评测帧数 | OmniVideoBench |
| `audio` | `false` 表示评测时未使用音轨 | OmniVideoBench |
| `upstreamLink` | 上游给的模型主页 | 多个 |

### 排序与排名规则（sync.mjs 统一处理）

`scripts/sync.mjs` 的 `sortRows()` 对每个视图做三件事：

1. 非基线行按主指标**降序**；`null` 排最后；
2. 依次赋 `rank = 1..n`，但**主指标为 null 的行不编号**；
3. 基线行按主指标降序排到表尾，并删除其 `rank`。

因此前端不应假设 `rows` 已按其它列排好——用户在页面上的排序是客户端行为。

## 2. 模型注册表 `data/models.json`

由 `npm run models:enrich` 生成（`scripts/enrich-models.mjs`）。

```jsonc
{
  "version": 1,
  "generatedAt": "2026-12-10T09:00:00.000Z",
  "models": { "<slug>": { /* 见下表 */ } }
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `slug` | string | 与榜单 `row.id` 一致 |
| `name` | string | 展示名 |
| `access` | `"open"` \| `"closed"` \| `null` | 来自榜单行，跨榜取第一个非空值 |
| `benchmarks` | string[] | 上榜的榜单 id 列表 |
| `org` | string \| null | 机构；优先取人工 pin，其次按仓库 owner 映射，再退回前缀规则 |
| `params` | string \| null | 参数量，从模型名里解析（如 `7B`、`30B`） |
| `links` | object | 入口，键固定为 `hf` / `modelscope` / `github` / `paper` / `homepage`，缺省则不出现该键 |
| `hf` | object \| null | `{ repo, downloads }`，仅在 HuggingFace 仓库确认存在时写入 |
| `note` | string \| null | 人工备注（闭源、类型说明等） |
| `auto` | boolean | 是否自动检索得到的（人工 pin 的条目为 `false`） |
| `skip` | boolean | 可选。`true` 表示基线条目，前端模型库会跳过 |
| `canonical` | — | 预留，未使用；别名合并目前在前端 `MERGE_INTO` 里做 |

### 链接是校验过的

`links` 里不会出现 404：

- `hf` 通过 HF API 索引确认仓库存在；
- `modelscope` 通过官方 model-info 接口确认（200 才收）；
- `github` / `paper` / `homepage` 来自人工 pin 或 `data/links.curated.json`，并由 `npm run links:verify` 逐个校验。

人工修正见 [`scripts/model-overrides.mjs`](../scripts/model-overrides.mjs)，文件头注释解释了为什么必须人工钉住（自动检索会命中同名项目，例如 TRACE 会匹配到 PII-Tracer）。

## 3. 重新生成

```bash
npm run sync              # 只重抓榜单
npm run models:enrich     # 只重算模型注册表
npm run links:verify      # 只校验出站链接
npm run sync -- --check   # 检查上游是否变化（CI 用）
```

顺序有依赖：`models:enrich` 依赖 `data/benchmarks/*.json` 里出现过的所有模型 slug。
