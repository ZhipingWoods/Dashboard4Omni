import { parseNumber, slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "omnibench",
  index: 6,
  name: "OmniBench",
  nameZh: "三模态理解",
  domain: "Tri-modal (Image + Audio + Text) Understanding",
  tagline: "图像、音频、文本三种模态的联合理解",
  description:
    "OmniBench 由 m-a-p 与中山大学等机构提出，专门评测模型「同时看图和听声音」的能力。同一批题目在四种输入条件下各跑一遍：图像+音频、文本+图像、文本+音频、文本+图像+音频，因此可以直接读出「加回一种模态到底涨了多少」。",
  sources: [
    { type: "homepage", label: "项目主页", url: "https://m-a-p.ai/OmniBench/" },
    { type: "leaderboard", label: "官方榜单", url: "https://m-a-p.ai/OmniBench/#leaderboard" },
    { type: "paper", label: "arXiv 2409.15272", url: "https://arxiv.org/abs/2409.15272" },
    { type: "dataset", label: "HuggingFace Dataset", url: "https://huggingface.co/datasets/m-a-p/OmniBench" },
  ],
  upstream: {
    url: "https://m-a-p.ai/OmniBench/leaderboard_data.json",
    adapter: "omnibench",
    note: "官方榜单以 JSON 提供（含四种模态条件的分项成绩）",
  },
  notes: [
    "各条件的上报并不完整：只有部分模型同时给出四种条件的成绩，缺失项显示为「—」。",
    "OLM = Omni-Language Model（原生支持音频），VLM/ALM 组合 = 视觉模型 + 音频模型拼接，接入方式不同。",
  ],
};

const CONDITIONS = [
  { key: "image-audio", id: "full", label: "图像 + 音频（全模态）", short: "全模态" },
  { key: "textual_image", id: "textual-image", label: "文本 + 图像", short: "文本+图像" },
  { key: "textual_audio", id: "textual-audio", label: "文本 + 音频", short: "文本+音频" },
  { key: "textual_image-audio", id: "textual-full", label: "文本 + 图像 + 音频", short: "文本+全模态" },
];

const TASKS = [
  ["speech", "Speech", "音频感知"],
  ["sound event", "Sound Event", "音频感知"],
  ["music", "Music", "音频感知"],
  ["action and activity", "Action & Activity", "视觉理解"],
  ["story description", "Story Description", "视觉理解"],
  ["plot inference", "Plot Inference", "视觉理解"],
  ["object identification and description", "Object Identification", "细节感知"],
  ["contextual and environmental questions", "Contextual & Environmental", "细节感知"],
  ["identity and relationship", "Identity & Relationship", "细节感知"],
  ["text and symbols", "Text & Symbols", "细节感知"],
  ["count and quantity", "Count & Quantity", "细节感知"],
];

const ACCESS_TYPES = {
  open_source_olm: "open",
  open_source_vlmalm: "open",
  proprietary_olm: "closed",
  proprietary_vlmalm: "closed",
};

const MODEL_KIND = {
  open_source_olm: "Omni-Language Model",
  proprietary_olm: "Omni-Language Model",
  open_source_vlmalm: "VLM / ALM 组合",
  proprietary_vlmalm: "VLM / ALM 组合",
};

function hasAny(values, keys) {
  return keys.some((k) => typeof values[k] === "number");
}

export async function run({ getJson }) {
  const data = await getJson(meta.upstream.url);
  const list = data.leaderboardData;
  if (!Array.isArray(list)) throw new Error("OmniBench: unexpected JSON shape");

  const rows = [];
  for (const entry of list) {
    const info = entry.info || {};
    const name = String(info.name || "").trim();
    if (!name) continue;

    const values = {};
    for (const c of CONDITIONS) {
      values[c.id] = parseNumber((entry[c.key] || {}).overall);
    }
    const full = entry["image-audio"] || {};
    for (const [raw] of TASKS) values[slugify(raw)] = parseNumber(full[raw]);
    values.overall = parseNumber(full.overall);

    const row = {
      id: slugify(name),
      name: name,
      access: ACCESS_TYPES[info.type] || null,
      values,
      extra: {},
    };
    if (info.size && info.size !== "-") row.extra.params = info.size;
    if (info.type) row.extra.kind = MODEL_KIND[info.type] || info.type;
    if (info.date) row.extra.date = info.date;
    if (info.source_link && /^https?:\/\//.test(info.source_link)) row.extra.upstreamLink = info.source_link;
    if (!Object.keys(row.extra).length) delete row.extra;
    rows.push(row);
  }
  if (!rows.length) throw new Error("OmniBench: no rows parsed");

  const conditionKeys = CONDITIONS.map((c) => c.id);
  const taskKeys = TASKS.map((t) => slugify(t[0]));

  const conditionRows = rows.filter((r) => hasAny(r.values, conditionKeys));
  const taskRows = rows.filter((r) => hasAny(r.values, taskKeys) || typeof r.values.overall === "number");

  return {
    ...meta,
    primaryMetric: { key: "overall", label: "Overall accuracy (image + audio)", unit: "%" },
    views: [
      {
        id: "conditions",
        label: "模态条件对比",
        subtitle: "四种输入条件下的总成绩",
        digits: 2,
        primary: "full",
        columns: CONDITIONS.map((c) => ({
          key: c.id,
          label: c.label,
          short: c.short,
          group: "输入模态",
          primary: c.id === "full",
        })),
        rows: conditionRows,
      },
      {
        id: "tasks",
        label: "全模态任务细分",
        subtitle: "图像 + 音频条件下的 11 类任务",
        digits: 2,
        primary: "overall",
        columns: [
          ...TASKS.map((t) => ({ key: slugify(t[0]), label: t[1], short: t[1], group: t[2] })),
          { key: "overall", label: "Overall", short: "Overall", group: "总分", primary: true },
        ],
        rows: taskRows,
      },
    ],
  };
}
