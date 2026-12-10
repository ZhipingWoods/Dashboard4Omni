import { slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "mmau-pro",
  index: 7,
  name: "MMAU-Pro",
  category: "General audio intelligence",
  category_zh: "音频通用智能",
  domain: "Audio General Intelligence",
  tagline: "The harder successor to MMAU: audio reasoning and specialist skills",
  tagline_zh: "MMAU 的升级版：更难的音频推理与专项能力",
  description:
    "MMAU-Pro is a full upgrade of MMAU (5,305 questions) that moves from understanding sound to reasoning with it. Beyond single-modality speech, music and environmental sound, it adds pairwise and three-way mixed tasks, and scores specialist skills on their own: spatial audio, voice and timbre, multi-audio, open-ended QA and instruction following.",
  description_zh:
    "MMAU-Pro 是 MMAU 的全面升级（5,305 道题），把考察范围从「听懂声音」推进到「用声音推理」：除语音、音乐、环境声三类单模态，还给出两两组合与三模态混合任务，并单独评测空间音频、声音克隆/音色、多音频混叠、开放式问答与指令遵循等专项能力。",
  sources: [
    { type: "homepage", label: "Project page", label_zh: "项目主页", url: "https://sonalkum.github.io/mmau-pro/" },
    { type: "leaderboard", label: "Official leaderboard", label_zh: "官方榜单", url: "https://sonalkum.github.io/mmau-pro/#leaderboard" },
    { type: "paper", label: "arXiv 2508.13992", url: "https://arxiv.org/abs/2508.13992" },
  ],
  upstream: {
    url: "https://sonalkum.github.io/mmau-pro/results.json",
    adapter: "mmau-pro",
    note: "Scores are published by the official page as results.json",
    note_zh: "官方页面以 results.json 提供分数",
  },
  notes: [
    "“-” means the model was not evaluated on that skill (for example, no open-ended QA or instruction following).",
    "MMAU-Pro and MMAU are different benchmarks with different size, difficulty and dimensions; do not compare scores across them.",
  ],
  notes_zh: [
    "「-」表示该模型未评测该项能力（例如不支持开放式问答或指令遵循）。",
    "MMAU-Pro 与榜单中的 MMAU 并非同一基准：题量、难度与维度均不同，不要跨榜比较分数。",
  ],
};

const COLUMNS = [
  { key: "sound", label: "Sound", short: "Sound", group: "Single modality", group_zh: "单模态" },
  { key: "music", label: "Music", short: "Music", group: "Single modality", group_zh: "单模态" },
  { key: "speech", label: "Speech", short: "Speech", group: "Single modality", group_zh: "单模态" },
  { key: "sound_music", label: " Sound + Music", short: "S+M", group: "Pairwise mix", group_zh: "双模态组合" },
  { key: "speech_music", label: "Speech + Music", short: "Sp+M", group: "Pairwise mix", group_zh: "双模态组合" },
  { key: "speech_sound", label: "Speech + Sound", short: "Sp+S", group: "Pairwise mix", group_zh: "双模态组合" },
  { key: "sound_music_speech", label: "Sound + Music + Speech", short: "S+M+Sp", group: "Three-way mix", group_zh: "三模态" },
  { key: "spatial", label: "Spatial Audio", short: "Spatial", group: "Specialist skills", group_zh: "专项能力" },
  { key: "voice", label: "Voice / Timbre", short: "Voice", group: "Specialist skills", group_zh: "专项能力" },
  { key: "multi_audio", label: "Multi-Audio", short: "Multi", group: "Specialist skills", group_zh: "专项能力" },
  { key: "open_ended", label: "Open-ended", short: "Open", group: "Specialist skills", group_zh: "专项能力" },
  { key: "if", label: "Instruction Following", short: "IF", group: "Specialist skills", group_zh: "专项能力" },
  { key: "average", label: "Average", short: "Avg", group: "Overall", group_zh: "总分", primary: true },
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
        label: "All skills",
        label_zh: "全部能力",
        subtitle: "Single / mixed / specialist",
        subtitle_zh: "单模态 / 组合 / 专项能力",
        digits: 1,
        primary: "average",
        columns: COLUMNS,
        rows,
      },
    ],
  };
}
