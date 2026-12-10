import { extractTables } from "../lib/html.mjs";
import { parseNumber, slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "worldsense",
  index: 5,
  name: "WorldSense",
  category: "Real-world understanding",
  category_zh: "真实世界理解",
  domain: "Real-world Omni Understanding",
  tagline: "World knowledge and commonsense from real audio-visual footage",
  tagline_zh: "真实场景下的音视频世界知识与常识推理",
  description:
    "WorldSense starts from real-world audio-visual footage across eight domains (tech, culture and politics, daily life, film, performance, games, sports, music) and tests whether a model can combine what it sees with what it hears into world knowledge. Many of its 8,260 questions need both audio and vision, so vision-only (V) and audio-only (A) models are listed for comparison.",
  description_zh:
    "WorldSense 从真实世界的音视频素材出发，覆盖科技、文化政治、日常生活、影视、表演、游戏、体育、音乐八个领域，评测模型把「看到的画面」和「听到的声音」结合成世界知识的能力。8,260 道题中有大量题目必须同时依赖音频与视觉才能作答，因此同时收录纯视觉（V）与纯音频（A）模型的成绩作为对照。",
  sources: [
    { type: "homepage", label: "Project page", label_zh: "项目主页", url: "https://jaaackhongggg.github.io/WorldSense/" },
    { type: "leaderboard", label: "Official leaderboard", label_zh: "官方榜单", url: "https://jaaackhongggg.github.io/WorldSense/#leaderboard" },
    { type: "paper", label: "arXiv 2502.04326", url: "https://arxiv.org/abs/2502.04326" },
  ],
  upstream: {
    url: "https://jaaackhongggg.github.io/WorldSense/",
    adapter: "worldsense",
    note: "Parsed from the Leaderboard table on the official page",
    note_zh: "解析官方页面中的 Leaderboard 表格",
  },
  notes: [
    "The modality column shows each model's input: A+V = audio + video, V = vision only, A = audio only.",
    "Vision-only and audio-only entries mean this board is not omni-only; mind the input modality when comparing.",
  ],
  notes_zh: [
    "「模态」列标注该模型接受的输入：A+V = 音视频全模态，V = 仅视觉，A = 仅音频。",
    "纯视觉/纯音频模型的存在说明该榜并非只考全模态模型，横向比较时需注意输入模态差异。",
  ],
};

const AFFILIATIONS = [
  "NJU & Tecent Youtu Lab",
  "Bytedance & NTU S-Lab",
  "Tsinghua & ByteDance",
  "CUHK & Shanghai AI Lab",
  "Shanghai AI Lab",
  "ByteDance",
  "Tsinghua",
  "Alibaba",
  "Nvidia",
  "OpenAI",
  "Anthropic",
  "Google",
  "AllenAI",
  "Meta",
  "PKU",
];

function splitModel(cell) {
  const text = String(cell || "").trim();
  for (const affiliation of AFFILIATIONS) {
    if (text.endsWith(" " + affiliation)) {
      return { name: text.slice(0, -(affiliation.length + 1)).trim(), affiliation };
    }
  }
  return { name: text, affiliation: null };
}

export async function run({ getText }) {
  const html = await getText(meta.upstream.url);
  const tables = extractTables(html);
  const table = tables.find((t) => (t.rows[0] || []).join(" ").includes("Tech & Science"));
  if (!table) throw new Error("WorldSense: leaderboard table not found");

  const head = table.rows[0].map((h) => h.trim());
  const domains = head.slice(4, head.length - 1);
  const rows = [];

  for (const raw of table.rows.slice(1)) {
    const model = splitModel(raw[1]);
    if (!model.name) continue;
    const values = {};
    domains.forEach((domain, i) => {
      values[slugify(domain)] = parseNumber(raw[4 + i]);
    });
    values.average = parseNumber(raw[raw.length - 1]);
    if (values.average === null) continue;

    const row = {
      id: slugify(model.name),
      name: model.name,
      access: null,
      values,
      extra: {},
    };
    if (model.affiliation) row.extra.affiliation = model.affiliation;
    const size = (raw[2] || "").trim();
    if (size && size !== "-") row.extra.params = size;
    const modality = (raw[3] || "").trim();
    if (modality) row.extra.modality = modality;
    if (!Object.keys(row.extra).length) delete row.extra;
    rows.push(row);
  }
  if (!rows.length) throw new Error("WorldSense: no rows parsed");

  return {
    ...meta,
    primaryMetric: { key: "average", label: "Average accuracy", unit: "%" },
    views: [
      {
        id: "all",
        label: "All domains",
        label_zh: "全部领域",
        subtitle: "Mean over eight domains",
        subtitle_zh: "八领域平均",
        digits: 1,
        primary: "average",
        columns: [
          ...domains.map((d) => ({ key: slugify(d), label: d, short: d, group: "Domain", group_zh: "领域" })),
          { key: "average", label: "Average", short: "Avg", group: "Overall", group_zh: "总分", primary: true },
        ],
        rows,
      },
    ],
  };
}
