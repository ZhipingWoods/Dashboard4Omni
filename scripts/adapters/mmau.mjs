import { slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "mmau",
  index: 3,
  name: "MMAU",
  nameZh: "音频理解",
  domain: "Audio Understanding & Reasoning",
  tagline: "大规模多任务音频理解与推理",
  description:
    "MMAU（Massive Multi-task Audio Understanding）包含约 1 万条人工标注音频问答，覆盖语音、环境声与音乐三大领域、27 类任务，评测音频语言模型在专家级知识下的感知与复杂推理能力。",
  sources: [
    { type: "homepage", label: "项目主页", url: "https://mmaubench.github.io/" },
    { type: "leaderboard", label: "官方榜单", url: "https://mmaubench.github.io/#leaderboard" },
    { type: "paper", label: "arXiv 2410.19168", url: "https://arxiv.org/abs/2410.19168" },
    { type: "code", label: "GitHub", url: "https://github.com/Sakshi113/MMAU" },
  ],
  upstream: {
    url: "https://mmaubench.github.io/leaderboard_data.json",
    adapter: "mmau",
    note: "官方榜单直接以 JSON 提供，便于自动同步",
  },
  freshness: {
    level: "lagging",
    note: "官方榜单更新较慢，最新条目为 Gemini 2.0 Flash / Audio Flamingo 2 一代；后续模型多在其论文中另行报告。",
  },
  notes: [
    "Test 为完整测试集，Test-mini 为 1,000 条快速验证集。",
    "Random Guess / Most Frequent Choice / Human 作为基线保留展示。",
  ],
};

const DOMAINS = [
  { key: "sound", label: "Sound" },
  { key: "music", label: "Music" },
  { key: "speech", label: "Speech" },
];

function columns() {
  const cols = [];
  for (const d of DOMAINS) {
    cols.push({ key: `${d.key}_test`, label: `${d.label} · Test`, short: d.label, group: "完整测试集 Test" });
  }
  for (const d of DOMAINS) {
    cols.push({ key: `${d.key}_mini`, label: `${d.label} · Mini`, short: d.label, group: "快速验证 Test-mini" });
  }
  cols.push({ key: "avg_test", label: "Avg · Test", short: "Avg", group: "总分", primary: true });
  cols.push({ key: "avg_mini", label: "Avg · Mini", short: "Mini", group: "总分" });
  return cols;
}

const TYPE_MAP = { open_source: "open", proprietary: "closed", human_expert: "baseline", random_guess: "baseline" };

function num(v) {
  if (v === null || v === undefined) return null;
  const n = Number(String(v).trim());
  return Number.isFinite(n) ? n : null;
}

export async function run({ getJson }) {
  const data = await getJson(meta.upstream.url);
  const list = data.leaderboardData || data;
  if (!Array.isArray(list)) throw new Error("MMAU: unexpected JSON shape");

  const rows = list.map((entry) => {
    const info = entry.info || {};
    const type = TYPE_MAP[info.type] || null;
    const values = {};
    for (const d of DOMAINS) {
      const block = entry[d.label] || entry[d.key] || {};
      values[`${d.key}_test`] = num(block["Test"]);
      values[`${d.key}_mini`] = num(block["Test-mini"]);
    }
    const avg = entry.Avg || {};
    values.avg_test = num(avg["Test"]);
    values.avg_mini = num(avg["Test-mini"]);

    const baseline = type === "baseline";
    const row = {
      id: slugify(info.name || "unknown"),
      name: info.name || "Unknown",
      access: baseline ? null : type,
      values,
    };
    if (baseline) row.baseline = info.type === "human_expert" ? "human" : "random";
    if (info.size && info.size !== "-") row.extra = { params: info.size };
    if (info.link && /^https?:\/\//.test(info.link)) {
      row.extra = { ...(row.extra || {}), upstreamLink: info.link };
    }
    return row;
  });

  return {
    ...meta,
    primaryMetric: { key: "avg_test", label: "Avg · Test", unit: "%" },
    views: [
      { id: "all", label: "全部模型", subtitle: "Full leaderboard", digits: 2, primary: "avg_test", columns: columns(), rows },
    ],
  };
}
