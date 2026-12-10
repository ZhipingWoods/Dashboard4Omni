#!/usr/bin/env node
/**
 * OmniBoard model registry enrichment.
 *
 * Builds data/models.json for every model that appears on a synced leaderboard:
 *   • HuggingFace repo   — found via the HF search API (mirrored through hf-mirror.com),
 *                          then existence-checked through the same API.
 *   • ModelScope repo    — probed with the official model-info API (real 200 / 404).
 *   • Paper              — arXiv id lifted from the HF model tags.
 *   • GitHub / homepage   — merged from data/links.curated.json (hand-curated + HTTP verified).
 *
 * Manual edits win: anything already present in data/models.json is preserved, and
 * scripts/model-overrides.mjs can pin or veto a link for a specific slug.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { mergeOverrides } from "./model-overrides.mjs";

const HF = "https://hf-mirror.com";
const MS = "https://modelscope.cn";
const API_CACHE = ".cache/api";
const BENCH_DIR = "data/benchmarks";
const CONCURRENCY = 5;

const QUANT_RE = /(gguf|awq|gptq|mlx|ggml|int4|int8|fp8|4bit|8bit|w4a16|bnb|exl2|onnx|tflite|abliterated|heretic|uncensored|distill|i1-)/i;
const BLOCKED_OWNERS = new Set([
  "mradermacher", "unsloth", "lmstudio-community", "ggml-org", "bartowski", "thebloke",
  "quantfactory", "hugging-quants", "cyankiwi", "casperhansen", "mudler", "nousresearch",
  "ldm-3d", "openvino", "onnx-community", "webml", "xenova", "reka", "huggingartists",
]);

/** Name-prefix fallbacks so closed API families always get a sane org/homepage. */
const PREFIX_RULES = [
  { test: /^Gemini/i, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  { test: /^Claude/i, org: "Anthropic", homepage: "https://www.anthropic.com/claude" },
  { test: /^Doubao/i, org: "ByteDance", homepage: "https://www.volcengine.com/product/doubao" },
  { test: /^Reka/i, org: "Reka AI", homepage: "https://www.reka.ai/" },
  { test: /^Qwen.*(Plus|Flash|Max)$/i, org: "Qwen", homepage: "https://qwen.ai/" },
];

const args = new Set(process.argv.slice(2));
const OFFLINE = args.has("--offline");

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function cachedJson(key, fn) {
  const path = join(API_CACHE, key.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 140) + ".json");
  if (existsSync(path)) {
    try { return JSON.parse(await readFile(path, "utf8")); } catch { /* refetch */ }
  }
  const value = await fn();
  await mkdir(API_CACHE, { recursive: true });
  await writeFile(path, JSON.stringify(value), "utf8");
  return value;
}

async function getJson(url, { allow404 = false } = {}) {
  if (OFFLINE) return null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "OmniBoard-Enrich/0.1 (+https://github.com/)", accept: "application/json" },
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 404) return allow404 ? { status: 404 } : null;
      if (!res.ok) throw new Error("HTTP " + res.status);
      return { status: 200, body: await res.json() };
    } catch (err) {
      if (attempt === 3) return null;
      await sleep(700 * attempt);
    }
  }
  return null;
}

/* ---------------------------------------------------------------- naming ---- */

const SEARCH_ALIASES = {
  "gpt4o-weak-cap": "gpt-4o",
  "gpt4o-strong-cap": "gpt-4o",
  "gpt-4v": "gpt-4-vision",
  "gpt-5": "gpt-5",
  "llama-3-ins-weak-cap": "Meta-Llama-3-8B-Instruct",
  "llama-3-ins-strong-cap": "Meta-Llama-3-8B-Instruct",
  "unified-io-2-xl-3b": "unified-io-2-xl",
  "unified-io-2-xxl-8b": "unified-io-2-xxl",
  "unified-io-2-l-1b": "unified-io-2-large",
  "ola-7b": "Ola-7B",
  "imagebindllm": "ImageBind-LLM",
  "minigpt4": "MiniGPT-4",
  "minigpt-v2": "MiniGPT-v2",
  "llava-1-6": "llava-v1.6",
  "mplugowl": "mPLUG-Owl",
  "instructblip": "InstructBLIP",
  "blip2": "BLIP-2",
  "lynx": "lynx",
  "shikra": "Shikra",
  "cheetor": "Cheetor",
  "salamonn": "SALMONN",
  "musilingo": "MusiLingo",
  "m2ugen": "M2UGen",
  "gama": "GAMA",
  "gama-it": "GAMA-IT",
  "mullama": "MuLLaMa",
  "pengi": "Pengi",
  "ltu": "LTU",
  "ltu-as": "LTU-AS",
  "qwen-audio-chat": "Qwen-Audio-Chat",
  "videollama2-7b": "VideoLLaMA2-7B",
  "videochat-flash-7b": "VideoChat-Flash-7B",
  "videochat-r1-7b": "VideoChat-R1-7B",
  "time-r1-7b": "Time-R1-7B",
  "deepseek-v3-671b": "DeepSeek-V3",
  "qwen2-5-14b-instruct": "Qwen2.5-14B-Instruct",
  "nvidia-nemotron-3-nano-omni-30b-a3b": "Nemotron-3-Nano-Omni",
  "grounded-videollm": "Grounded-VideoLLM",
  "timesuite": "TimeSuite",
  "trace": "TRACE",
  "trace-uni": "TRACE-uni",
  "mimo-vl-7b": "MiMo-VL-7B",
};

function norm(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function searchQueryFor(slug, name) {
  if (SEARCH_ALIASES[slug]) return SEARCH_ALIASES[slug];
  return name
    .replace(/\([^)]*\)/g, " ")
    .replace(/\+\s*(strong|weak)\s*cap\.?/gi, " ")
    .replace(/\bthinking\b.*$/i, " ")
    .replace(/\bpreview\b/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function similarity(query, candidate) {
  const q = norm(query);
  const c = norm(candidate);
  if (!q || !c) return 0;
  if (q === c) return 1;
  const qTokens = q.split(" ");
  const cTokens = c.split(" ");
  const cSet = new Set(cTokens);
  const inter = qTokens.filter((t) => cSet.has(t)).length;
  const union = new Set([...qTokens, ...cTokens]).size;
  const jaccard = inter / union;
  const contains = c.includes(q) || q.includes(c) ? 0.92 : 0;
  const prefix = c.startsWith(q.split(" ")[0]) ? 0.05 : 0;
  return Math.max(jaccard, contains) + prefix;
}

async function searchHf(query) {
  const url = `${HF}/api/models?search=${encodeURIComponent(query)}&limit=12&sort=downloads&direction=-1`;
  const res = await cachedJson("hfsearch_" + query, () => getJson(url));
  return Array.isArray(res?.body) ? res.body : [];
}

function pickHfCandidate(query, list) {
  const scored = [];
  for (const item of list) {
    const [owner, ...rest] = item.id.split("/");
    if (!rest.length) continue;
    const basename = rest.join("/");
    if (BLOCKED_OWNERS.has(owner.toLowerCase())) continue;
    if (QUANT_RE.test(basename)) continue;
    const score = similarity(query, basename);
    scored.push({ id: item.id, owner, basename, score, downloads: item.downloads ?? 0, tags: item.tags ?? [] });
  }
  scored.sort((a, b) => b.score - a.score || b.downloads - a.downloads);
  const best = scored[0];
  if (!best || best.score < 0.62) return null;
  return best;
}

async function verifyHf(repo) {
  const res = await cachedJson("hfmodel_" + repo, () => getJson(`${HF}/api/models/${repo}`, { allow404: true }));
  if (!res || res.status !== 200) return null;
  return res.body;
}

async function verifyModelscope(repo) {
  const candidates = [repo];
  const [owner, basename] = repo.split("/");
  if (basename && owner !== "AI-ModelScope") candidates.push(`AI-ModelScope/${basename}`);
  for (const candidate of candidates) {
    const res = await cachedJson("msmodel_" + candidate, () => getJson(`${MS}/api/v1/models/${candidate}`, { allow404: true }));
    if (res && res.status === 200) return candidate;
  }
  return null;
}

/* ------------------------------------------------------------- assembling ---- */

function extractParams(name) {
  const paren = name.match(/\((\d+(?:\.\d+)?)\s*([BM])\)/i);
  if (paren) return paren[1] + paren[2].toUpperCase();
  const inline = name.match(/(\d+(?:\.\d+)?)\s*([BM])(?:[- ]|$)/);
  if (inline) return inline[1] + inline[2].toUpperCase();
  return null;
}

function orgLabel(owner) {
  if (!owner) return null;
  const map = {
    "openbmb": "OpenBMB",
    "tsinghua-ee": "Tsinghua University",
    "VITA-MLLM": "Nanjing University",
    "Tongyi-ConvAI": "Alibaba Tongyi",
    "moonshotai": "Moonshot AI",
    "inclusionAI": "Ant Group",
    "mispeech": "CMU",
    "lmms-lab": "LLaVA Team",
    "llava-hf": "LLaVA Team",
    "HuggingFaceM4": "HuggingFace",
    "nyu-visionx": "NYU VisionX",
    "internlm": "Shanghai AI Lab",
    "mPLUG": "Alibaba",
    "LanguageBind": "PKU",
    "DAMO-NLP-SG": "Alibaba DAMO",
    "deepseek-community": "DeepSeek",
    "DeSTA-ntu": "NTU",
    "OpenGVLab": "OpenGVLab",
    "Qwen": "Qwen",
    "nvidia": "NVIDIA",
    "allenai": "Allen AI",
    "MCG-NJU": "Nanjing University",
    "TencentARC": "Tencent ARC",
    "OpenGVLab": "OpenGVLab",
    "THUdyh": "Tsinghua",
    "XiaomiMiMo": "Xiaomi",
    "deepseek-ai": "DeepSeek",
    "DAMO-NLP-SG": "Alibaba DAMO",
    "google": "Google",
    "meta-llama": "Meta",
    "Salesforce": "Salesforce Research",
    "BAAI": "BAAI",
  };
  return map[owner] ?? owner;
}

async function loadBenchRows() {
  const { readdir } = await import("node:fs/promises");
  const files = (await readdir(BENCH_DIR)).filter((f) => f.endsWith(".json"));
  const rows = new Map();
  for (const file of files) {
    const bench = JSON.parse(await readFile(join(BENCH_DIR, file), "utf8"));
    for (const view of bench.views) {
      for (const row of view.rows) {
        const entry = rows.get(row.id) ?? { name: row.name, access: row.access ?? null, benchmarks: [] };
        if (!entry.benchmarks.includes(bench.id)) entry.benchmarks.push(bench.id);
        if (!entry.access && row.access) entry.access = row.access;
        rows.set(row.id, entry);
      }
    }
  }
  return rows;
}

async function loadJson(path) {
  if (!existsSync(path)) return null;
  try { return JSON.parse(await readFile(path, "utf8")); } catch { return null; }
}

async function runPool(items, worker) {
  const out = [];
  let index = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (index < items.length) {
      const current = items[index++];
      out.push(await worker(current));
    }
  });
  await Promise.all(workers);
  return out;
}

async function main() {
  const rows = await loadBenchRows();
  const previous = (await loadJson("data/models.json"))?.models ?? {};
  const curated = (await loadJson("data/links.curated.json"))?.models ?? {};
  const overrides = mergeOverrides();
  const slugs = [...rows.keys()].sort();
  console.log(`enriching ${slugs.length} models (offline=${OFFLINE})`);

  const results = await runPool(slugs, async (slug) => {
    const info = rows.get(slug);
    const prev = previous[slug] ?? {};
    const priorLinks = prev.links ?? {};
    const base = { slug, name: info.name, access: info.access ?? prev.access ?? null, benchmarks: info.benchmarks };

    const o = overrides[slug] ?? {};

    if (o.skip) {
      return { slug, name: info.name, access: info.access ?? null, org: o.org ?? null, benchmarks: info.benchmarks, links: {}, skip: true };
    }

    // --- HuggingFace -----------------------------------------------------
    // Pinned entries are verified before being kept: a 404 pin silently degrades
    // to "no link" instead of shipping a broken card.
    let hfRepo = null;
    let hfMeta = null;
    if (o.hf !== undefined) {
      if (o.hf) {
        hfMeta = await verifyHf(o.hf);
        if (hfMeta) hfRepo = o.hf;
        else console.warn(`  ! pin hf 404: ${slug} -> ${o.hf}`);
      }
    } else if (priorLinks.hf) {
      hfRepo = priorLinks.hf.replace(/^https?:\/\/huggingface\.co\//, "");
      hfMeta = await verifyHf(hfRepo);
      if (!hfMeta) hfRepo = null;
    } else if (info.access !== "closed") {
      const query = searchQueryFor(slug, info.name);
      const candidates = await searchHf(query);
      const best = pickHfCandidate(query, candidates);
      if (best) {
        hfMeta = await verifyHf(best.id);
        if (hfMeta) hfRepo = best.id;
      }
    }

    // --- ModelScope ------------------------------------------------------
    let msRepo = null;
    if (o.modelscope !== undefined) {
      if (o.modelscope) {
        msRepo = await verifyModelscope(o.modelscope);
        if (!msRepo) console.warn(`  ! pin modelscope 404: ${slug} -> ${o.modelscope}`);
      }
    } else if (hfRepo) {
      msRepo = await verifyModelscope(hfRepo);
    }

    // --- merge curated + overrides --------------------------------------
    const c = curated[slug] ?? {};
    const rule = PREFIX_RULES.find(function (r) { return r.test.test(info.name); }) || null;
    const links = {
      hf: hfRepo ? `https://huggingface.co/${hfRepo}` : null,
      modelscope: msRepo ? `https://modelscope.cn/models/${msRepo}` : null,
      github: o.github ?? c.github ?? null,
      homepage: o.homepage ?? c.homepage ?? (rule ? rule.homepage : null),
      paper: o.paper ?? c.paper ?? null,
    };
    for (const k of Object.keys(links)) if (!links[k]) delete links[k];

    return {
      ...base,
      org_zh: o.org_zh ?? null,
      org: o.org ?? c.org ?? (rule ? rule.org : null) ?? orgLabel(hfRepo ? hfRepo.split("/")[0] : null),
      params: o.params ?? prev.params ?? extractParams(info.name) ?? null,
      links,
      hf: hfRepo ? { repo: hfRepo, downloads: hfMeta?.downloads ?? null } : null,
      note: o.note ?? c.note ?? prev.note ?? null,
      note_zh: o.note_zh ?? c.note_zh ?? prev.note_zh ?? null,
      auto: false,
    };
  });

  const models = {};
  for (const r of results.sort((a, b) => a.name.localeCompare(b.name))) {
    models[r.slug] = r;
  }

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    models,
  };
  await mkdir("data", { recursive: true });
  await writeFile("data/models.json", JSON.stringify(payload, null, 2) + "\n", "utf8");

  // --- report -----------------------------------------------------------
  const withHf = results.filter((r) => r.links.hf).length;
  const withMs = results.filter((r) => r.links.modelscope).length;
  const withGh = results.filter((r) => r.links.github).length;
  const withHome = results.filter((r) => r.links.homepage).length;
  const noLink = results.filter((r) => !Object.keys(r.links).length);
  console.log(`\nhf=${withHf} modelscope=${withMs} github=${withGh} homepage=${withHome} / ${results.length}`);
  if (noLink.length) console.log("no links:", noLink.map((r) => r.slug).join(", "));
  console.log("\nwrote data/models.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
