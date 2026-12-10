const NAMED_ENTITIES = {
  "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"',
  "&#39;": "'", "&apos;": "'", "&mdash;": "-", "&ndash;": "-", "&times;": "x",
  "&middot;": ".", "&hellip;": "...", "&rsquo;": "'", "&lsquo;": "'",
  "&ldquo;": '"', "&rdquo;": '"',
};

export function decodeEntities(s) {
  let out = s;
  for (const [k, v] of Object.entries(NAMED_ENTITIES)) out = out.split(k).join(v);
  out = out.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)));
  out = out.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
  return out;
}

export function stripTags(s) {
  return decodeEntities(String(s).replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/** Parse every <tr> of a table fragment into arrays of cell text, expanding colspan. */
export function parseTableRows(tableHtml) {
  const rows = [];
  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let m;
  while ((m = rowRe.exec(tableHtml))) {
    const cells = [];
    const cellRe = /<(t[dh])\b([^>]*)>([\s\S]*?)<\/\1>/gi;
    let c;
    while ((c = cellRe.exec(m[1]))) {
      const attrs = c[2] || "";
      const spanMatch = attrs.match(/colspan\s*=\s*["']?(\d+)/i);
      const span = spanMatch ? Math.min(Number(spanMatch[1]), 12) : 1;
      // Keep <sup>/<sub> content but drop script/style noise
      const inner = c[3].replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
      cells.push(stripTags(inner));
      for (let i = 1; i < span; i++) cells.push("");
    }
    if (cells.some((x) => x !== "")) rows.push(cells);
  }
  return rows;
}

/**
 * Extract tables in document order, paired with their nearest preceding heading.
 * @returns {{ heading: string, rows: string[][] }[]}
 */
export function extractTables(html) {
  const tables = [];
  const headingRe = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  const tokens = [];
  let m;
  while ((m = tableRe.exec(html))) tokens.push({ kind: "table", index: m.index, body: m[1], end: m.index + m[0].length });
  while ((m = headingRe.exec(html))) tokens.push({ kind: "heading", index: m.index, text: stripTags(m[2]) });
  tokens.sort((a, b) => a.index - b.index);

  let heading = "";
  for (const tk of tokens) {
    if (tk.kind === "heading") {
      heading = tk.text;
      continue;
    }
    const rows = parseTableRows(tk.body);
    if (rows.length) tables.push({ heading, rows });
  }
  return tables;
}
