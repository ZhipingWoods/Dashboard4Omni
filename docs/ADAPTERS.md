# 适配器编写指南

新增一个榜单 = 新增一个适配器文件 + 在 `scripts/sync.mjs` 的 `ADAPTERS` 数组里注册。前端无需改动。

## 1. 文件位置

```
scripts/adapters/<adapter-id>.mjs
```
文件名即 `meta.upstream.adapter`，用于来源卡片显示采集方式。

## 2. 必须导出的两样东西

```js
export const meta = { /* 静态元数据 */ };
export async function run(ctx) { /* 抓取并归一化 */ return bench; }
```

## 3. `meta` 字段

| 字段 | 类型 | 必有 | 说明 |
|---|---|---|---|
| `id` | string | ✓ | 榜单 slug，同时是输出文件名 `data/benchmarks/<id>.json` |
| `index` | number | ✓ | 展示序号，决定 tab 顺序（现有 1–8） |
| `name` | string | ✓ | 英文名 |
| `category` / `category_zh` | string | ✓ | 英文 / 中文短分类标签 |
| `domain` | string | ✓ | 领域全称 |
| `tagline` / `tagline_zh` | string | ✓ | 一句话定位（英 / 中） |
| `description` | string | ✓ | 介绍；前端只渲染第一句，注意把核心信息放在句号前 |
| `sources` | array | ✓ | `{ type, label, url }`，`type` 取 `homepage` / `leaderboard` / `paper` / `code` / `dataset` |
| `upstream` | object | ✓ | `{ url, adapter, note?, static? }` |
| `notes` | string[] | — | 口径备注 |
| `freshness` | object | — | `{ level, note, note_zh }`，上游停滞时必填 |

> **双语约定**：英文是默认字段，页面默认显示英文；中文放在同名加 `_zh` 后缀的字段里（`category` / `category_zh`、`tagline` / `tagline_zh`、`description` / `description_zh`、`notes` / `notes_zh`，以及 `sources[].label_zh`、`upstream.note_zh`、`freshness.note_zh`、`views[].label_zh` / `subtitle_zh`、`columns[].label_zh` / `short_zh` / `group_zh`、模型注册表的 `org_zh` / `note_zh`）。英文本身就是英文时（如 `Speech`、`R1@0.3`）不必写 `_zh`，前端会回退到英文字段。


> 这些字段会**原样**写进 JSON，所以别在 `meta` 里放函数或循环引用。

## 4. `run(ctx)` 契约

`ctx` 由 `sync.mjs` 注入，只有两个方法：

```js
await ctx.getText(url, opts?)  // → string   （带磁盘缓存、重试、UA、超时）
await ctx.getJson(url, opts?)  // → 解析后的 JSON
```

`opts`：`{ cacheKey?, fresh?, retries?, timeoutMs? }`。`--fresh` 会强制绕过缓存。

**返回值**必须形如：

```js
{
  ...meta,                                  // 展开 meta，前端靠它拿 id/index/name…
  primaryMetric: { key, label, unit },
  views: [{
    id, label, subtitle?, digits, primary,
    columns: [{ key, label, short, group, primary? }],
    rows:    [{ id, name, access, values, baseline?, extra? }],
  }],
}
```

`run()` **不需要**排序、编号或写 `asOf` / `syncedAt`——`sync.mjs` 会统一处理（见 [`DATA.md`](./DATA.md) 的「排序与排名规则」一节）。

## 5. 可复用的工具

### 抓 HTML 表格（`scripts/lib/html.mjs`）

| 函数 | 用途 |
|---|---|
| `extractTables(html)` | 返回 `[{ heading, rows }]`，每个 `<table>` 与它前面最近的标题配对；`rows` 已展开 colspan |
| `parseTableRows(tableHtml)` | 只解析单张表 |
| `stripTags(html)` / `decodeEntities(s)` | 清洗文本 |

### 解析数字（`scripts/lib/normalize.mjs`）

| 函数 | 行为 |
|---|---|
| `parseNumber(raw)` | `"57.81-14.0"`→`57.81`；`"-"` / `"—"` / `"n/a"` / 空→`null`；去掉千分位逗号 |
| `parseDelta(raw)` | 取出尾部的增减量：`"57.81-14.0"`→`-14` |
| `slugify(name)` | 转 slug；保留字母数字，其余折叠为 `-` |
| `parseModelLabel(label)` | → `{ name, access, footnote, original }`，能从 `(Open Source)` / `(Closed)` 与 `†‡§` 脚注里剥出授权状态 |
| `digitsOf(values)` | 推断小数位，供 `digits` 使用 |

## 6. 完整的最小示例

```js
import { extractTables } from "../lib/html.mjs";
import { parseNumber, slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "my-bench",
  index: 9,
  name: "MyBench",
  category: "Visual reasoning",
  category_zh: "视觉推理",
  domain: "Visual Reasoning",
  tagline: "One-line positioning",
  tagline_zh: "一句话定位",
  description: "One-sentence intro. A second sentence is fine, but the page shows only the first.",
  description_zh: "一句话介绍。第二句也会写，但页面上只显示到第一个句号。",
  sources: [
    { type: "leaderboard", label: "Official leaderboard", label_zh: "官方榜单", url: "https://example.com/#leaderboard" },
  ],
  upstream: { url: "https://example.com/", adapter: "my-bench" },
};

export async function run({ getText }) {
  const html = await getText(meta.upstream.url);
  const table = extractTables(html)[0];
  if (!table) throw new Error("MyBench: table not found");

  const rows = table.rows.slice(1).map((raw) => ({
    id: slugify(raw[0]),
    name: raw[0].trim(),
    access: null,
    values: { score: parseNumber(raw[1]) },
  })).filter((r) => r.values.score !== null && r.name);

  if (!rows.length) throw new Error("MyBench: no rows parsed");

  return {
    ...meta,
    primaryMetric: { key: "score", label: "Score", unit: "%" },
    views: [{
      id: "all",
      label: "全部模型",
      digits: 2,
      primary: "score",
      columns: [{ key: "score", label: "Score", short: "Score", group: "总分", primary: true }],
      rows,
    }],
  };
}
```

## 7. 注册

在 `scripts/sync.mjs` 顶部：

```js
import * as myBench from "./adapters/my-bench.mjs";
const ADAPTERS = [ /* …, */ myBench ];
```

然后 `npm run sync`。前端会自动出现第 9 个 tab、总览卡与来源卡（顺序由 `index` 决定）。

## 8. 提交前检查

- [ ] `npm run sync` 输出该榜单 `ok — N view(s), M rows`，数字合理
- [ ] 打开页面确认：条形榜、总览卡、来源卡都出现，且**没有空列**
- [ ] `access` 没把握时填 `null`，不要在木有依据时猜 open/closed
- [ ] 基线行（人类/随机）标了 `baseline: true`，它们不该出现在排名里
- [ ] 上游停滞就把 `freshness` 补上，别让读者误以为数据新鲜
- [ ] `npm run links:verify` 全绿

## 9. 常见坑

| 现象 | 原因 |
|---|---|
| 前端某个榜单整块空白 | `run()` 里抛错但被 `--check` 忽略；看 `npm run sync` 的 FAILED 行 |
| 条形图全是一个长度 | 主指标列填了近似值或被 `parseNumber` 截断（如上游用 `%` 且换行） |
| 模型名重复出现 | 同一模型在上游有多个别名；在 `scripts/model-overrides.mjs` 的 `MERGE_INTO` 里合并 |
| 链接错配到同名项目 | 自动检索的固有问题，必须人工 pin，见 overrides 文件头 |
