import { slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "timelens",
  index: 2,
  name: "TimeLens-Bench",
  category: "Video temporal grounding",
  category_zh: "视频时序定位",
  domain: "Video Temporal Grounding",
  tagline: "Video temporal grounding with quality-checked data",
  tagline_zh: "视频时序定位 · 带质量校验的 VTG 基准",
  description:
    "TimeLens-Bench revisits data quality in video temporal grounding (VTG) and provides quality-checked test sets from Charades, ActivityNet and QVHighlights. Metrics are R1@0.3 / R1@0.5 / R1@0.7 and mIoU; the combined score is the mean of the 12 metrics.",
  description_zh:
    "TimeLens-Bench 重新审视视频时序定位（VTG）的数据质量，在 Charades / ActivityNet / QVHighlights 三个来源上提供经过质量校验的评测集，指标为 R1@0.3 / R1@0.5 / R1@0.7 与 mIoU，综合分为 12 项指标均值。",
  sources: [
    { type: "homepage", label: "Project page", label_zh: "项目主页", url: "https://timelens-arc-lab.github.io/" },
    { type: "leaderboard", label: "Official leaderboard", label_zh: "官方榜单", url: "https://timelens-arc-lab.github.io/#leaderboard" },
    { type: "paper", label: "arXiv 2512.14698", url: "https://arxiv.org/abs/2512.14698" },
    { type: "code", label: "GitHub", url: "https://github.com/TencentARC/TimeLens" },
  ],
  upstream: {
    url: "https://timelens-arc-lab.github.io/static/js/index.js",
    adapter: "timelens",
    note: "Leaderboard data is embedded in the page script as the leaderboardData constant",
    note_zh: "榜单数据内嵌于页面脚本 leaderboardData 常量",
  },
  notes: [
    "Avg is the arithmetic mean of 12 metrics (3 datasets × 4 metrics).",
    "The official page has separate Proprietary and Open-Source tables; this board merges them and lets you filter by access.",
  ],
  notes_zh: [
    "综合分 Avg = 12 项指标（3 数据集 × 4 指标）的算术平均。",
    "官方页面区分 Proprietary 与 Open-Source 两张表，本看板合并展示并支持按可见性筛选。",
  ],
};

const DATASETS = [
  { prefix: "c", label: "Charades", id: "charades" },
  { prefix: "a", label: "ActivityNet", id: "activitynet" },
  { prefix: "q", label: "QVHighlights", id: "qvhighlights" },
];
const METRICS = [
  { suffix: "r1_03", label: "R1@0.3", short: "R1.3" },
  { suffix: "r1_05", label: "R1@0.5", short: "R1.5" },
  { suffix: "r1_07", label: "R1@0.7", short: "R1.7" },
  { suffix: "miou", label: "mIoU", short: "mIoU" },
];

function columns() {
  const cols = [];
  for (const d of DATASETS) {
    for (const m of METRICS) {
      cols.push({ key: `${d.prefix}_${m.suffix}`, label: `${d.label} ${m.label}`, short: `${m.short}`, group: d.label });
    }
  }
  cols.push({ key: "avg", label: "Avg", short: "Avg", group: "Combined", group_zh: "综合", primary: true });
  return cols;
}

/** Extract the first balanced {...} block starting at or after `from`. */
function extractBalancedObject(source, from) {
  const start = source.indexOf("{", from);
  if (start < 0) throw new Error("TimeLens: leaderboardData object not found");
  let depth = 0;
  let quote = null;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    const prev = source[i - 1];
    if (quote) {
      if (ch === quote && prev !== "\\") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error("TimeLens: unbalanced leaderboardData object");
}

function computeAverage(model) {
  const keys = [];
  for (const d of DATASETS) for (const m of METRICS) keys.push(`${d.prefix}_${m.suffix}`);
  let sum = 0, n = 0;
  for (const k of keys) {
    const v = model[k];
    if (typeof v === "number" && Number.isFinite(v)) { sum += v; n++; }
  }
  return n ? Number((sum / n).toFixed(1)) : null;
}

function toRows(list, access) {
  return (list || []).map((m) => {
    const row = { id: slugify(m.model), name: m.model, access, values: { avg: computeAverage(m) } };
    for (const d of DATASETS) for (const mt of METRICS) {
      const v = m[`${d.prefix}_${mt.suffix}`];
      row.values[`${d.prefix}_${mt.suffix}`] = typeof v === "number" ? Number(v.toFixed(2)) : null;
    }
    if (m.url) row.extra = { href: m.url };
    return row;
  });
}

export async function run({ getText }) {
  const js = await getText(meta.upstream.url);
  const marker = js.indexOf("const leaderboardData");
  if (marker < 0) throw new Error("TimeLens: marker const leaderboardData not found");
  const objectText = extractBalancedObject(js, marker);
  // The literal is plain JS (unquoted keys, trailing commas) — evaluate in isolation.
  const data = new Function(`"use strict"; return (${objectText});`)();

  const rows = [...toRows(data.proprietary, "closed"), ...toRows(data.opensource, "open")];
  if (!rows.length) throw new Error("TimeLens: no rows parsed");

  return {
    ...meta,
    primaryMetric: { key: "avg", label: "Avg over 12 metrics", unit: "" },
    views: [
      {
        id: "all",
        label: "All models",
        label_zh: "全部模型",
        subtitle: "Combined view",
        digits: 1,
        primary: "avg",
        columns: columns(),
        rows,
      },
    ],
  };
}
