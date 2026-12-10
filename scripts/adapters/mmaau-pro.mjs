import { slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "mmau-pro",
  index: 7,
  name: "MMAU-Pro",
  nameZh: "音频通用智能",
  domain: "Audio General Intelligence",
  tagline: "MMAU 的升级版：更难的音频推理与专项能力",
  description:
    "MMAU-Pro 是 MMAU 的全面升级（5,305 道题），把考察范围从「听懂声音」推进到「用声音推理」：除语音、音乐、环境声三类单模态，还给出两两组合与三模态混合任务，并单独评测空间音频、声音克隆/音色、多音频混叠、开放式问答与指令遵循等专项能力。",
  sources: [
    { type: "homepage", label: "项目主页", url: "https://sonalkum.github.io/mmau-pro/" },
    { type: "leaderboard", label: "官方榜单", url: "https://sonalkum.github.io/mmau-pro/#leaderboard" },
    { type: "paper", label: "arXiv 2508.13992", url: "https://arxiv.org/abs/2508.13992" },
  ],
  upstream: {
    url: "https://sonalkum.github.io/mmau-pro/results.json",
    adapter: "mmau-pro",
    note: "官方页面以 results.json 提供分数",
  },
  notes: [
    "「-」表示该模型未评测该项能力（例如不支持开放式问答或指令遵循）。",
    "MMAU-Pro 与榜单中的 MMAU 并非同一基准：题量、难度与维度均不同，不要跨榜比较分数。",
  ],
};

const COLUMNS = [
  { key: "sound", label: "Sound", short: "Sound", group: "单模态" },
  { key: "music", label: "Music", short: "Music", group: "单模态" },
  { key: "speech", label: "Speech", short: "Speech", group: "单模态" },
  { key: "sound_music", label: " Sound + Music", short: "S+M", group: "双模态组合" },
  { key: "speech_music", label: "Speech + Music", short: "Sp+M", group: "双模态组合" },
  { key: "speech_sound", label: "Speech + Sound", short: "Sp+S", group: "双模态组合" },
  { key: "sound_music_speech", label: "Sound + Music + Speech", short: "S+M+Sp", group: "三模态" },
  { key: "spatial", label: "Spatial Audio", short: "Spatial", group: "专项能力" },
  { key: "voice", label: "Voice / Timbre", short: "Voice", group: "专项能力" },
  { key: "multi_audio", label: "Multi-Audio", short: "Multi", group: "专项能力" },
  { key: "open_ended", label: "Open-ended", short: "Open", group: "专项能力" },
  { key: "if", label: "Instruction Following", short: "IF", group: "专项能力" },
  { key: "average", label: "Average", short: "Avg", group: "总分", primary: true },
];

const BASELINE = /^(human|random choice|most frequent choice|random guess)/i;

export async function run({ getJson }) {
  const data = await getJson(meta.upstream.url);
  if (!Array.isArray(data)) throw new Error("MMAU-Pro: results.json is not an array");

  const rows = [];
  for (const entry of data) {
    const name = String(entry.model || "").trim();
    if (!name) continue;
    const scores = entry.scores || {};
    const values = {};
    for (const c of COLUMNS) {
      const v = scores[c.key];
      values[c.key] = typeof v === "number" ? v : null;
    }
    if (values.average === null) continue;

    const isBaseline = BASELINE.test(name);
    const row = {
      id: slugify(name),
      name: name,
      access: null,
      values,
    };
    if (isBaseline) {
      row.baseline = /^human/i.test(name) ? "human" : "random";
    } else {
      row.extra = {};
      if (entry.size && entry.size !== "-") row.extra.params = entry.size;
      if (entry.link && /^https?:\/\//.test(entry.link)) row.extra.upstreamLink = entry.link;
      if (!Object.keys(row.extra).length) delete row.extra;
    }
    rows.push(row);
  }
  if (!rows.length) throw new Error("MMAU-Pro: no rows parsed");

  return {
    ...meta,
    primaryMetric: { key: "average", label: "Average accuracy", unit: "%" },
    views: [
      {
        id: "all",
        label: "全部能力",
        subtitle: "单模态 / 组合 / 专项能力",
        digits: 1,
        primary: "average",
        columns: COLUMNS,
        rows,
      },
    ],
  };
}
