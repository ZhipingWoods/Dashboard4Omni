#!/usr/bin/env node
/**
 * Verify every outbound URL in data/models.json (and the benchmark sources).
 *
 *   node scripts/verify-links.mjs          # report, exit 1 on any broken link
 *   node scripts/verify-links.mjs --fix    # null out broken model links and rewrite models.json
 *
 * huggingface.co itself is not reachable from every network, so HF repos are checked
 * through the hf-mirror.com API, which proxies the canonical repo index.
 */
import { readFile, writeFile } from "node:fs/promises";

const args = new Set(process.argv.slice(2));
const FIX = args.has("--fix");
const CONCURRENCY = 5;
const RETRY_STATUS = new Set([0, 403, 429, 500, 502, 503, 504]);

async function status(url, attempt = 1) {
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0 (compatible; OmniBoard-LinkCheck/0.1)", accept: "text/html,application/json" },
      signal: AbortSignal.timeout(6000),
    });
    return res.status;
  } catch {
    return 0;
  }
}

async function withRetry(fn) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const result = await fn();
    if (result === true) return true;
    if (attempt < 2) await new Promise((r) => setTimeout(r, 700));
  }
  return false;
}

async function check(link) {
  const { type, url } = link;
  if (/^https?:\/\/huggingface\.co\/datasets\//.test(url)) {
    const repo = url.replace(/^https?:\/\/huggingface\.co\/datasets\//, "");
    return (await status(`https://hf-mirror.com/api/datasets/${repo}`)) === 200;
  }
  if (type === "hf") {
    const repo = url.replace(/^https?:\/\/huggingface\.co\//, "");
    return withRetry(async () => (await status(`https://hf-mirror.com/api/models/${repo}`)) === 200);
  }
  if (type === "modelscope") {
    const repo = url.replace(/^https?:\/\/modelscope\.cn\/models\//, "");
    return withRetry(async () => (await status(`https://modelscope.cn/api/v1/models/${repo}`)) === 200);
  }
  if (type === "github") {
    /* github.com HTML and the REST API are both intermittently blocked or rate
       limited from CI sandboxes; raw.githubusercontent.com stays reachable and
       answers the real question (does this repo exist?) via its default branch. */
    const repo = url.replace(/^https?:\/\/github\.com\//, "").split(/[?#]/)[0].replace(/\/+$/, "");
    const branches = ["HEAD", "main", "master"];
    return withRetry(async () => {
      for (const branch of branches) {
        const code = await status("https://raw.githubusercontent.com/" + repo + "/" + branch + "/README.md");
        if (code === 200) return true;
        if (code === 404) continue;
      }
      return false;
    });
  }
  return withRetry(async () => {
    const code = await status(url);
    return code >= 200 && code < 400;
  });
}

async function pool(items, worker) {
  const out = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (i < items.length) {
        const item = items[i++];
        out.push(await worker(item));
      }
    })
  );
  return out;
}

async function main() {
  const modelsFile = "data/models.json";
  const registry = JSON.parse(await readFile(modelsFile, "utf8"));

  const checks = [];
  for (const [slug, model] of Object.entries(registry.models)) {
    for (const [type, url] of Object.entries(model.links ?? {})) {
      if (url) checks.push({ slug, type, url });
    }
  }

  const sources = [];
  for (const id of ["daily-omni", "timelens", "mmau", "embspatial"]) {
    const bench = JSON.parse(await readFile(`data/benchmarks/${id}.json`, "utf8"));
    for (const s of bench.sources) sources.push({ slug: id, type: "source:" + s.type, url: s.url });
  }

  const all = [...checks, ...sources];
  const byUrl = new Map();
  for (const c of all) {
    if (!byUrl.has(c.url)) byUrl.set(c.url, []);
    byUrl.get(c.url).push(c);
  }
  const unique = [...byUrl.keys()].map((url) => ({ url: url, type: (byUrl.get(url)[0].type) }));
  console.log(`checking ${all.length} links → ${unique.length} unique URLs (${checks.length} model + ${sources.length} source)\n`);

  let done = 0;
  const brokenUrls = new Set();
  await pool(unique, async (c) => {
    const ok = await check(c);
    done++;
    if (done % 20 === 0) process.stdout.write("  checked " + done + "/" + unique.length + "\n");
    if (!ok) brokenUrls.add(c.url);
    return null;
  });
  const broken = all.filter((c) => brokenUrls.has(c.url));

  if (!broken.length) {
    console.log("all links OK");
    return;
  }

  for (const b of broken) console.log(`BROKEN  ${b.slug}  [${b.type}]  ${b.url}`);

  if (FIX) {
    for (const b of broken) {
      if (!b.slug || b.type.startsWith("source:")) continue;
      delete registry.models[b.slug]?.links?.[b.type];
    }
    await writeFile(modelsFile, JSON.stringify(registry, null, 2) + "\n", "utf8");
    console.log(`\nremoved ${broken.length} broken link(s); rewrote ${modelsFile}`);
    return;
  }
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
