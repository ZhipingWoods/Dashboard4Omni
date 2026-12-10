import { extractTables } from "../lib/html.mjs";
import { parseNumber, slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "embspatial",
  index: 4,
  name: "EmbSpatial-Bench",
  nameZh: "具身空间理解",
  domain: "Embodied Spatial Understanding",
  tagline: "具身场景下的自我中心空间关系理解",
  description:
    "EmbSpatial-Bench 从 Matterport3D / AI2-THOR / ScanNet 具身场景自动构建 3,640 道多选题，覆盖 6 类空间关系，以第一人称视角评测视觉语言模型的空间理解能力。论文同时报告生成式（Generation）与似然（Likelihood）两种评测策略。",
  sources: [
    { type: "paper", label: "arXiv 2406.05756", url: "https://arxiv.org/abs/2406.05756" },
    { type: "code", label: "GitHub", url: "https://github.com/mengfeidu/EmbSpatial-Bench" },
    { type: "dataset", label: "HuggingFace Dataset", url: "https://huggingface.co/datasets/Phineas476/EmbSpatial-Bench" },
  ],
  upstream: {
    url: "https://arxiv.org/html/2406.05756v1",
    adapter: "embspatial",
    note: "该基准暂无独立在线榜单，数据取自论文 Table 2",
    static: true,
  },
  freshness: {
    level: "static",
    note: "官方未维护在线榜单，数据同步自论文 Table 2（2024 年 6 月），此后发布日期的新模型未收录。",
  },
  notes: [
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
        label: "全部模型",
        subtitle: "Table 2 · zero-shot accuracy",
        digits: 2,
        primary: "generation",
        columns: [
          { key: "generation", label: "Generation", short: "Gen", group: "评测策略", primary: true },
          { key: "likelihood", label: "Likelihood", short: "Like", group: "评测策略" },
        ],
        rows,
      },
    ],
  };
}
