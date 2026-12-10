#!/usr/bin/env node
/**
 * OmniBoard sync — refresh every leaderboard from its official upstream.
 *
 *   node scripts/sync.mjs            # fetch (cache-friendly) and rewrite data/benchmarks/*.json
 *   node scripts/sync.mjs --fresh    # ignore the local HTTP cache
 *   node scripts/sync.mjs --check    # exit 1 if any upstream differs from the committed snapshot
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { getText, getJson } from "./lib/http.mjs";
import * as dailyOmni from "./adapters/daily-omni.mjs";
import * as timelens from "./adapters/timelens.mjs";
import * as mmau from "./adapters/mmau.mjs";
import * as embspatial from "./adapters/embspatial.mjs";
import * as worldsense from "./adapters/worldsense.mjs";
import * as omnibench from "./adapters/omnibench.mjs";
import * as mmauPro from "./adapters/mmaau-pro.mjs";
import * as omniVideoBench from "./adapters/omnivideobench.mjs";

const ADAPTERS = [
  dailyOmni,
  timelens,
  mmau,
  embspatial,
  worldsense,
  omnibench,
  mmauPro,
  omniVideoBench,
];
const OUT_DIR = "data/benchmarks";
const args = new Set(process.argv.slice(2));
const checkMode = args.has("--check");
const fresh = args.has("--fresh");

const SORT_KEYS = new Set(["avg", "avg_test", "generation"]);

function sortRows(view) {
  const key = view.primary;
  const rows = [...view.rows];
  const rankable = rows.filter((r) => !r.baseline);
  const baselines = rows.filter((r) => r.baseline);

  rankable.sort((a, b) => {
    const av = a.values[key];
    const bv = b.values[key];
    if (av === null && bv === null) return a.name.localeCompare(b.name);
    if (av === null) return 1;
    if (bv === null) return -1;
    return bv - av;
  });
  let nextRank = 0;
  rankable.forEach((r) => {
    if (r.values[key] === null || r.values[key] === undefined) {
      delete r.rank;
    } else {
      r.rank = ++nextRank;
    }
  });
  baselines.sort((a, b) => (b.values[key] ?? 0) - (a.values[key] ?? 0));
  baselines.forEach((r) => {
    delete r.rank;
  });
  return { ...view, rows: [...rankable, ...baselines], sortKey: key };
}

function stamp(bench, now) {
  return {
    ...bench,
    asOf: bench.asOf ?? now.slice(0, 10),
    syncedAt: now,
    views: bench.views.map(sortRows),
  };
}

function stable(obj) {
  return JSON.stringify(obj, null, 2) + "\n";
}

async function readExisting(id) {
  try {
    return await readFile(join(OUT_DIR, `${id}.json`), "utf8");
  } catch {
    return null;
  }
}

async function main() {
  const startedAt = new Date();
  const ctx = { getText: (url, opts = {}) => getText(url, { ...opts, fresh }), getJson: (url, opts = {}) => getJson(url, { ...opts, fresh }) };
  const errors = [];
  const results = [];

  for (const mod of ADAPTERS) {
    const id = mod.meta.id;
    process.stdout.write(`• ${id.padEnd(12)} `);
    try {
      const bench = await mod.run(ctx);
      results.push(bench);
      const rowCount = bench.views.reduce((n, v) => n + v.rows.length, 0);
      console.log(`ok — ${bench.views.length} view(s), ${rowCount} rows`);
    } catch (err) {
      console.log(`FAILED — ${err.message}`);
      errors.push({ id, message: err.message });
    }
  }

  if (checkMode) {
    let dirty = false;
    for (const bench of results) {
      const now = new Date().toISOString();
      const next = stable(stamp(bench, now));
      const prev = await readExisting(bench.meta_id ?? bench.id);
      // createdAt fields deliberately ignored: compare payload shape only
      const a = JSON.parse(next);
      const b = prev ? JSON.parse(prev) : null;
      const same = b && JSON.stringify({ ...a, syncedAt: "" , asOf: "" }) === JSON.stringify({ ...b, syncedAt: "", asOf: "" });
      if (!same) {
        dirty = true;
        console.log(`  differs: ${bench.id}`);
      }
    }
    if (errors.length) process.exit(2);
    console.log(dirty ? "upstream changed — run `npm run sync`" : "snapshot up to date");
    process.exit(dirty ? 1 : 0);
  }

  if (errors.length) {
    console.error(`\n${errors.length} adapter(s) failed; refusing to write partial data.`);
    process.exit(1);
  }

  const now = new Date().toISOString();
  await mkdir(OUT_DIR, { recursive: true });
  const stamped = [];
  for (const bench of results) {
    const payload = stamp(bench, now);
    stamped.push(payload);
    await writeFile(join(OUT_DIR, `${bench.id}.json`), stable(payload), "utf8");
  }

  const manifest = {
    generatedAt: now,
    elapsedMs: Date.now() - startedAt.getTime(),
    benchmarks: stamped.map((b) => ({
      id: b.id,
      index: b.index,
      name: b.name,
      category: b.category,
      category_zh: b.category_zh,
      domain: b.domain,
      tagline: b.tagline,
      tagline_zh: b.tagline_zh,
      asOf: b.asOf ?? now.slice(0, 10),
      file: `data/benchmarks/${b.id}.json`,
      views: b.views.map((v) => ({ id: v.id, label: v.label, label_zh: v.label_zh, rows: v.rows.length })),
      primary: b.views[0].primary,
      top: b.views[0].rows.filter((r) => !r.baseline)[0] ?? null,
      source: b.sources.find((s) => s.type === "leaderboard") ?? b.sources[0],
    })),
  };
  await writeFile("data/manifest.json", stable(manifest), "utf8");
  console.log(`\nwrote ${results.length} benchmark file(s) + data/manifest.json in ${manifest.elapsedMs}ms`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
