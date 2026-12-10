import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const CACHE_DIR = ".cache";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/122.0 Safari/537.36 OmniBoard-Sync/0.1 (+https://github.com/)";

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function cached(key) {
  const path = join(CACHE_DIR, key);
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

async function store(key, text) {
  const path = join(CACHE_DIR, key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, "utf8");
}

/**
 * Fetch text with retries, transparent on-disk cache and a browser-ish UA.
 * @param {string} url
 * @param {{ cacheKey?: string, fresh?: boolean, retries?: number, timeoutMs?: number }} [opts]
 */
export async function getText(url, opts = {}) {
  const { cacheKey, fresh = false, retries = 3, timeoutMs = 45000 } = opts;
  const key = cacheKey || url.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120);

  if (!fresh) {
    const hit = await cached(key);
    if (hit) return hit;
  }

  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(url, {
        headers: { "user-agent": UA, accept: "*/*" },
        signal: ctrl.signal,
        redirect: "follow",
      });
      clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      const text = await res.text();
      await store(key, text);
      return text;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(1200 * attempt);
    }
  }
  throw new Error(`GET ${url} failed: ${lastErr && lastErr.message}`);
}

export async function getJson(url, opts = {}) {
  const text = await getText(url, opts);
  return JSON.parse(text);
}
