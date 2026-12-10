import { extractTables } from "../lib/html.mjs";
import { parseNumber, slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "embspatial",
  index: 4,
  name: "EmbSpatial-Bench",
  category: "Embodied spatial understanding",
  category_zh: "具身空间理解",
  domain: "Embodied Spatial Understanding",
  tagline: "Egocentric spatial relations in embodied scenes",
  tagline_zh: "具身场景下的自我中心空间关系理解",
  description:
    "EmbSpatial-Bench builds 3,640 multiple-choice questions automatically from Matterport3D, AI2-THOR and ScanNet scenes. It covers 6 spatial relations and tests vision-language models from a first-person view. The paper reports two evaluation strategies: generation and likelihood.",
  description_zh:
    "EmbSpatial-Bench 从 Matterport3D / AI2-THOR / ScanNet 具身场景自动构建 3,640 道多选题，覆盖 6 类空间关系，以第一人称视角评测视觉语言模型的空间理解能力。论文同时报告生成式（Generation）与似然（Likelihood）两种评测策略。",
  sources: [
    { type: "paper", label: "arXiv 2406.05756", url: "https://arxiv.org/abs/2406.05756" },
    { type: "code", label: "GitHub", url: "https://github.com/mengfeidu/EmbSpatial-Bench" },
    { type: "dataset", label: "HuggingFace Dataset", url: "https://huggingface.co/datasets/Phineas476/EmbSpatial-Bench" },
  ],
  upstream: {
    url: "https://arxiv.org/html/2406.05756v1",
    adapter: "embspatial",
    note: "No standalone online leaderboard; data comes from Table 2 of the paper",
    note_zh: "该基准暂无独立在线榜单，数据取自论文 Table 2",
    static: true,
  },
  freshness: {
    level: "static",
    note: "There is no maintained online leaderboard. Data is synced from Table 2 of the paper (June 2024); models released later are not included.",
    note_zh: "官方未维护在线榜单，数据同步自论文 Table 2（2024 年 6 月），此后发布日期的新模型未收录。",
  },
  notes: [
    "No maintained online leaderboard; this table is synced from Table 2 of the paper (2024).",
    "Human is the expert ceiling (90.33%); “-” means the paper did not report that strategy.",
  ],
  notes_zh: [
    "官方未维护在线榜单，本表同步自论文 Table 2（2024）。",
    "Human 为人类专家上限（90.33%）；「-」表示论文未报告该策略下的结果。",
  ],
};

const ACCESS = {
  "GPT-4V": "closed",
  "Qwen-VL-Max": "closed",
  Human: "baseline",
};

export async function run({ getText }) {
  const html = await getText(meta.upstream.url);
  const tables = extractTables(html);
  const table = tables.find((t) => {
    const head = (t.rows[0] || []).join(" ").toLowerCase();
    return head.includes("generation") && head.includes("likelihood");
  });
  if (!table) throw new Error("EmbSpatial: results table not found");

  const rows = [];
  for (const raw of table.rows.slice(1)) {
    const label = (raw[0] || "").trim();
    if (!label) continue;
    const name = label.replace(/\s*\(([^()]*)\)\s*$/, "").trim();
    const generation = parseNumber(raw[1]);
    const likelihood = parseNumber(raw[2]);
    if (generation === null && likelihood === null) continue;
    const access = ACCESS[name] ?? (name === "Human" ? "baseline" : "open");
    const row = { id: slugify(name), name, access, values: { generation, likelihood } };
    if (access === "baseline") row.baseline = "human";
    rows.push(row);
  }
  if (!rows.length) throw new Error("EmbSpatial: no rows parsed");

  return {
    ...meta,
    primaryMetric: { key: "generation", label: "Accuracy (generation)", unit: "%" },
    views: [
      {
        id: "all",
        label: "All models",
        label_zh: "全部模型",
        subtitle: "Table 2 · zero-shot accuracy",
        digits: 2,
        primary: "generation",
        columns: [
          { key: "generation", label: "Generation", short: "Gen", group: "Strategy", group_zh: "评测策略", primary: true },
          { key: "likelihood", label: "Likelihood", short: "Like", group: "Strategy", group_zh: "评测策略" },
        ],
        rows,
      },
    ],
  };
}
