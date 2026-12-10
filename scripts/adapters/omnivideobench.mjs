import { slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "omnivideobench",
  index: 8,
  name: "OmniVideoBench",
  category: "Long-video audio-visual understanding",
  category_zh: "长视频音视频理解",
  domain: "Audio-Visual Long-Video Understanding",
  tagline: "Watching and listening at once, pushed to long videos",
  tagline_zh: "把「看画面」和「听声音」同时推到长视频上",
  description:
    "OmniVideoBench, from Southeast University and others, measures how well omni-modal models understand video when audio and video arrive together. Questions are split by video length into 0–1, 1–5, 5–10 and 10–30 minutes to show how models decay as videos get longer.",
  description_zh:
    "OmniVideoBench 由东南大学等机构提出，专门衡量全模态模型在音视频同时输入时的视频理解能力。题目按视频时长划分为 0–1 分钟、1–5 分钟、5–10 分钟与 10–30 分钟四档，用来观察模型随视频变长时的衰减情况。",
  sources: [
    { type: "homepage", label: "Project page", label_zh: "项目主页", url: "https://omnivideobench.github.io/omnivideobench_home/" },
    { type: "leaderboard", label: "Official leaderboard", label_zh: "官方榜单", url: "https://omnivideobench.github.io/omnivideobench_home/#leaderboard" },
    { type: "paper", label: "arXiv 2510.10689", url: "https://arxiv.org/abs/2510.10689" },
  ],
  upstream: {
    url: "https://omnivideobench.github.io/omnivideobench_home/static/data/leaderboard.json",
    adapter: "omnivideobench",
    note: "Scores are published by the official page as leaderboard.json",
    note_zh: "官方页面以 leaderboard.json 提供分数",
  },
  notes: [
    "A “no audio” mark means the model ran without the audio track (vision only) and is not directly comparable with true audio-visual models.",
    "Length buckets show long-video decay; the overall score is computed slightly differently from the mean of the buckets.",
  ],
  notes_zh: [
    "「无音频」标记表示该模型在评测时未使用音轨（纯视觉输入），与真正同时使用音视频的模型不可直接比较。",
    "时长分档用于观察长视频衰减；总分与各档分数的平均值口径略有差异。",
  ],
};

const COLUMNS = [
  { key: "short", label: "(0, 1] min", short: "0–1m", group: "Video length", group_zh: "视频时长" },
  { key: "medium", label: "(1, 5] min", short: "1–5m", group: "Video length", group_zh: "视频时长" },
  { key: "long", label: "(5, 10] min", short: "5–10m", group: "Video length", group_zh: "视频时长" },
  { key: "ultraLong", label: "(10, 30] min", short: "10–30m", group: "Video length", group_zh: "视频时长" },
  { key: "overall", label: "Overall", short: "Overall", group: "Overall", group_zh: "总分", primary: true },
];

export async function run({ getJson }) {
  const data = await getJson(meta.upstream.url);
  const list = data.models || data;
  if (!Array.isArray(list)) throw new Error("OmniVideoBench: unexpected JSON shape");

  const rows = [];
  for (const entry of list) {
    const name = String(entry.name || "").trim();
    if (!name) continue;
    const values = {
      overall: typeof entry.overall === "number" ? entry.overall : null,
      short: typeof entry.short === "number" ? entry.short : null,
      medium: typeof entry.medium === "number" ? entry.medium : null,
      long: typeof entry.long === "number" ? entry.long : null,
      ultraLong: typeof entry.ultraLong === "number" ? entry.ultraLong : null,
    };
    if (values.overall === null) continue;

    const row = { id: slugify(name), name: name, access: null, values, extra: {} };
    if (entry.company) row.extra.affiliation = entry.company;
    if (entry.params && entry.params !== "-") row.extra.params = String(entry.params);
    if (entry.frames && entry.frames !== "-") row.extra.frames = String(entry.frames);
    if (entry.no_audio === true) row.extra.audio = false;
    if (entry.link && /^https?:\/\//.test(entry.link)) row.extra.upstreamLink = entry.link;
    if (!Object.keys(row.extra).length) delete row.extra;
    rows.push(row);
  }
  if (!rows.length) throw new Error("OmniVideoBench: no rows parsed");

  return {
    ...meta,
    primaryMetric: { key: "overall", label: "Overall accuracy", unit: "%" },
    views: [
      {
        id: "all",
        label: "All lengths",
        label_zh: "全部时长",
        subtitle: "Bucketed by video length",
        subtitle_zh: "按视频时长分档",
        digits: 2,
        primary: "overall",
        columns: COLUMNS,
        rows,
      },
    ],
  };
}
