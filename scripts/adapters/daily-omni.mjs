import { extractTables } from "../lib/html.mjs";
import { parseNumber, parseDelta, parseModelLabel, slugify } from "../lib/normalize.mjs";

export const meta = {
  id: "daily-omni",
  index: 1,
  name: "Daily-Omni",
  category: "Omni-modal understanding",
  category_zh: "全模态理解",
  domain: "Omni-modal Understanding",
  tagline: "Temporal alignment and reasoning across audio and video",
  tagline_zh: "音视频跨模态时序对齐与推理",
  description:
    "Daily-Omni targets everyday videos where seeing and hearing happen at once. It tests whether a model can align audio events with visual events on a shared timeline, then compare, use context, order events, infer and reason. The random-guess baseline is 25%.",
  description_zh:
    "Daily-Omni 面向日常视频中「看 + 听」同时发生的场景，评测模型能否在时间轴上对齐音频事件与视觉事件，并完成比较、上下文理解、事件顺序、推断与推理。随机猜测基线为 25%。",
  sources: [
    { type: "homepage", label: "Project page", label_zh: "项目主页", url: "https://lliar-liar.github.io/Daily-Omni/" },
    { type: "leaderboard", label: "Official leaderboard", label_zh: "官方榜单", url: "https://lliar-liar.github.io/Daily-Omni/#leaderboard" },
    { type: "paper", label: "arXiv 2505.17862", url: "https://arxiv.org/abs/2505.17862" },
    { type: "code", label: "GitHub", url: "https://github.com/lliar-liar/Daily-Omni" },
  ],
  upstream: { url: "https://lliar-liar.github.io/Daily-Omni/", adapter: "daily-omni" },
  notes: [
    "Random-guess accuracy is 25%.",
    "The omni-modal view requires visual and audio input together; the other views are the official modality ablations.",
  ],
  notes_zh: [
    "随机猜测准确率为 25%。",
    "「全模态」视图要求模型同时使用视觉与音频输入；其余视图为官方提供的模态消融。",
  ],
};

const DIMS = [
  { key: "avAlign", label: "AV Align", short: "AV", group: "Skill", group_zh: "能力维度" },
  { key: "comparison", label: "Comparison", short: "Comp", group: "Skill", group_zh: "能力维度" },
  { key: "context", label: "Context", short: "Ctx", group: "Skill", group_zh: "能力维度" },
  { key: "eventSeq", label: "Event Seq", short: "Evt", group: "Skill", group_zh: "能力维度" },
  { key: "inference", label: "Inference", short: "Infer", group: "Skill", group_zh: "能力维度" },
  { key: "reasoning", label: "Reasoning", short: "Reas", group: "Skill", group_zh: "能力维度" },
];
const DURATIONS = [
  { key: "dur30", label: "30s", short: "30s", group: "Video length", group_zh: "视频时长" },
  { key: "dur60", label: "60s", short: "60s", group: "Video length", group_zh: "视频时长" },
];
const AVG = [{ key: "avg", label: "Avg", short: "Avg", group: "Overall", group_zh: "总分", primary: true }];

const VIEW_SPEC = [
  { match: /With Visual and Audio/i, id: "omni-av", label: "Omni · visual + audio", label_zh: "全模态 · 视觉 + 音频", subtitle: "Omni-modal LMs, visual + audio" },
  { match: /Omni-Modal.*Visual Only/i, id: "omni-visual", label: "Omni models · visual only", label_zh: "全模态模型 · 仅视觉", subtitle: "Omni-modal LMs, visual only" },
  { match: /Omni-Modal.*Audio Only/i, id: "omni-audio", label: "Omni models · audio only", label_zh: "全模态模型 · 仅音频", subtitle: "Omni-modal LMs, audio only" },
  { match: /Visual Language Models/i, id: "vision-only", label: "Vision models", label_zh: "纯视觉模型", subtitle: "Vision-language models" },
  { match: /Audio Language Models/i, id: "audio-only", label: "Audio models", label_zh: "纯音频模型", subtitle: "Audio-language models" },
  { match: /Textual Language Models/i, id: "text-only", label: "Text-only models", label_zh: "纯文本模型", subtitle: "Text-only LLMs" },
];

function classifyView(heading) {
  return VIEW_SPEC.find((v) => v.match.test(heading));
}

function buildView(spec, table) {
  const rows = table.rows;
  const header = rows[0] || [];
  const modelCol = header.findIndex((h) => /method|model/i.test(h));
  if (modelCol !== 0 && modelCol !== -1) return null;

  const parsed = [];
  for (const raw of rows.slice(1)) {
    const label = raw[0] || "";
    if (!label) continue;
    if (/^[†‡§]/.test(label)) continue;

    const numeric = raw.slice(1).map((c) => c);
    const values = {};
    let count = 0;

    DIMS.forEach((d, i) => {
      const v = parseNumber(numeric[i]);
      values[d.key] = v;
      if (v !== null) count++;
    });
    DURATIONS.forEach((d, i) => {
      const v = parseNumber(numeric[6 + i]);
      values[d.key] = v;
      if (v !== null) count++;
    });
    const avgRaw = numeric[8];
    const avg = parseNumber(avgRaw);
    values.avg = avg;
    if (avg !== null) count++;

    if (count < 3) continue;

    const { name, access, footnote } = parseModelLabel(label);
    const row = { id: slugify(name), name, access, values };
    const delta = parseDelta(avgRaw);
    if (delta !== null) row.extra = { delta };
    if (footnote) row.footnote = footnote;
    parsed.push(row);
  }
  if (!parsed.length) return null;

  return {
    id: spec.id,
    label: spec.label,
    label_zh: spec.label_zh,
    subtitle: spec.subtitle,
    digits: 2,
    primary: "avg",
    columns: [...DIMS, ...DURATIONS, ...AVG],
    rows: parsed,
  };
}

export async function run({ getText }) {
  const html = await getText(meta.upstream.url);
  const tables = extractTables(html);
  const views = [];
  for (const table of tables) {
    const spec = classifyView(table.heading);
    if (!spec || views.some((v) => v.id === spec.id)) continue;
    const view = buildView(spec, table);
    if (view) views.push(view);
  }
  if (!views.length) throw new Error("Daily-Omni: no leaderboard tables parsed");
  return { ...meta, primaryMetric: { key: "avg", label: "Avg accuracy", unit: "%" }, views };
}
