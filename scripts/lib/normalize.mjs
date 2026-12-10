export function parseNumber(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).replace(/,/g, "").replace(/[–—]/g, "-").trim();
  if (!s || s === "-" || s === "—" || s.toLowerCase() === "n/a") return null;
  const exact = s.match(/^(-?\d+(?:\.\d+)?)$/);
  if (exact) return Number(exact[1]);
  const trailingDelta = s.match(/^(-?\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)$/);
  if (trailingDelta) return Number(trailingDelta[1]);
  const lead = s.match(/^(-?\d+(?:\.\d+)?)/);
  return lead ? Number(lead[1]) : null;
}

/** "-14.0" style deltas that Daily-Omni prints next to ablation scores. */
export function parseDelta(raw) {
  const s = String(raw ?? "").trim();
  const m = s.match(/-?\d+(?:\.\d+)?([+-]\d+(?:\.\d+)?)$/);
  return m ? Number(m[1]) : null;
}

export function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[®™©]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Normalise a leaderboard row label into { name, access, footnote }. */
export function parseModelLabel(label) {
  const original = String(label).trim();
  const access = /\(\s*open[- ]?source\s*\)|\(\s*open\s*\)/i.test(original)
    ? "open"
    : /\(\s*closed[- ]?source\s*\)|\(\s*closed\s*\)/i.test(original)
      ? "closed"
      : null;

  let name = original
    .replace(/\s*\(\s*(?:open|closed)(?:[- ]?source)?\s*\)\s*[†‡§*]?/gi, " ")
    .replace(/\s*[†‡§*]+\s*$/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  const footnoteMatch = original.match(/[†‡§]/);
  return { name, access, footnote: footnoteMatch ? footnoteMatch[0] : null, original };
}

export function digitsOf(values) {
  let d = 0;
  for (const v of values) {
    if (v === null || v === undefined) continue;
    const s = String(v);
    const dot = s.indexOf(".");
    if (dot >= 0) d = Math.max(d, s.length - dot - 1);
  }
  return Math.min(d, 2);
}
