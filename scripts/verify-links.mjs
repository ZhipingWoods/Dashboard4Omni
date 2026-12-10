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
const CONCURRENCY = 6;

async function status(url, attempt = 1) {
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0 (compatible; OmniBoard-LinkCheck/0.1)", accept: "text/html,application/json" },
      signal: AbortSignal.timeout(20000),
    });
    return res.status;
  } catch {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 800 * attempt));
      return status(url, attempt + 1);
    }
    return 0;
  }
}

async function check(link) {
  const { type, url } = link;
  if (/^https?:\/\/huggingface\.co\/datasets\//.test(url)) {
    const repo = url.replace(/^https?:\/\/huggingface\.co\/datasets\//, "");
    return (await status(`https://hf-mirror.com/api/datasets/${repo}`)) === 200;
  }
  if (type === "hf") {
    const repo = url.replace(/^https?:\/\/huggingface\.co\//, "");
    return (await status(`https://hf-mirror.com/api/models/${repo}`)) === 200;
  }
  if (type === "modelscope") {
    const repo = url.replace(/^https?:\/\/modelscope\.cn\/models\//, "");
    return (await status(`https://modelscope.cn/api/v1/models/${repo}`)) === 200;
  }
  if (type === "github") {
    const repo = url.replace(/^https?:\/\/github\.com\//, "").split(/[?#]/)[0].replace(/\/+$/, "");
    const code = await status(`https://github.com/${repo}`);
    return code === 200;
  }
  const code = await status(url);
  return code >= 200 && code < 400;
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
  console.log(`checking ${all.length} links (${checks.length} model + ${sources.length} source)\n`);

  const results = await pool(all, async (c) => ({ ...c, ok: await check(c) }));
  const broken = results.filter((r) => !r.ok);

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
