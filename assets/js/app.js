import { barRows, radar, donut, iso3d } from "./charts.js";

/**
 * OmniBoard — static leaderboard dashboard.
 * No framework, no build step: fetch three JSON artifacts and render.
 * Data contract lives in scripts/sync.mjs (benchmarks) and scripts/enrich-models.mjs (registry).
 */
const SITE_REPO = "https://github.com/"; /* replace with your repo, or serve from *.github.io for auto-detect */
/* Column layout that keeps near-duplicate hues apart: with four cards per row,
   the vertical neighbours are what the eye compares. Board colours stay pinned to
   the manifest index; only the reading order changes. */
const DISPLAY_ORDER = [
  "daily-omni", "timelens", "mmau", "embspatial",
  "omnibench", "worldsense", "omnivideobench", "mmau-pro",
];

const state = {
  manifest: null,
  order: [],          /* benchmark ids in upstream index order */
  benches: {},        /* id -> benchmark payload */
  models: {},         /* slug -> registry entry */
  active: "daily-omni",
  view: null,
  sort: new Map(),    /* "bench:view" -> { key, dir } */
  expanded: new Set(),
  access: "all",
  chartMode: "chart",   /* charts first: the page should read visually, not as a spreadsheet */
  query: "",
  modelQuery: "",
  modelAccess: "all",
};

/* ------------------------------------------------------------------ utils -- */
function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function fmt(v, digits) {
  if (v === null || v === undefined) return "—";
  return Number(v).toFixed(digits == null ? 1 : digits);
}
function fmtInt(n) {
  return Number(n).toLocaleString("en-US");
}
function pad2(n) {
  return n < 10 ? "0" + n : String(n);
}
function timeAgo(iso) {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  if (!isFinite(then)) return "—";
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return "刚刚";
  if (mins < 60) return mins + " 分钟前";
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours + " 小时前";
  const days = Math.round(hours / 24);
  if (days < 30) return days + " 天前";
  return new Date(iso).toISOString().slice(0, 10);
}
function stamp(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (!isFinite(d.getTime())) return "—";
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
}
function orgMark(org) {
  const s = String(org || "?").trim();
  return esc(s.charAt(0).toUpperCase());
}
function accessTag(access) {
  if (access === "open") return '<span class="tag tag--open">开源</span>';
  if (access === "closed") return '<span class="tag tag--closed">闭源</span>';
  return "";
}

function pillRow(links, compact) {
  const order = ["hf", "modelscope", "github", "paper", "homepage"];
  const icons = {
    hf: ["i-hub", "HuggingFace"],
    modelscope: ["i-layers", "ModelScope"],
    github: ["i-github", "GitHub"],
    paper: ["i-paper", "arXiv"],
    homepage: ["i-link", "官方主页"],
  };
  let html = "";
  for (let i = 0; i < order.length; i++) {
    const key = order[i];
    const url = links ? links[key] : null;
    const meta = icons[key];
    if (!url) continue;
    html +=
      '<a class="link-pill" href="' + esc(url) + '" target="_blank" rel="noreferrer noopener" title="' + meta[1] + '">' +
      '<svg class="ico" aria-hidden="true"><use href="#' + meta[0] + '"></use></svg>' +
      (compact ? "" : meta[1]) +
      "</a>";
  }
  return html;
}

/** The board's identity colour family: strong / tint / dark layers. */
function benchNum(id) {
  const idx = (state.benchIndex && state.benchIndex[id]) || 0;
  return idx ? (((idx - 1) % 8) + 1) : 0;
}
function benchVar(id) {
  const n = benchNum(id);
  return n ? "var(--bench-" + n + ")" : "var(--ink)";
}
function benchVars(id) {
  const n = benchNum(id);
  if (!n) return "";
  return "--bench:var(--bench-" + n + ");--bench-tint:var(--bench-tint-" + n + ");--bench-dark:var(--bench-dark-" + n + ")";
}
/** Exactly one style attribute, so bench vars and layout vars can coexist. */
function benchStyle(id, extra) {
  const parts = [benchVars(id), extra || ""].filter(Boolean).join(";");
  return parts ? ' style="' + parts + '"' : "";
}

/* ----------------------------------------------------------------- motion -- */
const REDUCED_MOTION = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function countUp(el, target, digits, duration) {
  const toText = function (v) { return digits === null ? fmtInt(Math.round(v)) : Number(v).toFixed(digits); };
  if (REDUCED_MOTION) { el.textContent = toText(target); return; }
  const started = performance.now();
  const dur = duration || 900;
  function tick(now) {
    const p = Math.min(1, (now - started) / dur);
    el.textContent = toText(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
    else el.textContent = toText(target);
  }
  requestAnimationFrame(tick);
}

/** Figures count up, bars grow from zero: motion shows the number arriving. */
function runMotion(root) {
  if (!root) return;
  root.querySelectorAll("[data-count]").forEach(function (el) {
    const target = parseFloat(el.getAttribute("data-count"));
    if (!isFinite(target)) return;
    const digits = el.getAttribute("data-digits");
    countUp(el, target, digits === null ? null : Number(digits));
  });
  const grow = function () {
    root.querySelectorAll("[data-w]").forEach(function (el) { el.style.width = el.getAttribute("data-w") + "%"; });
    root.querySelectorAll("[data-wv]").forEach(function (el) { el.style.setProperty("--w", el.getAttribute("data-wv")); });
  };
  if (REDUCED_MOTION) grow();
  else requestAnimationFrame(function () { requestAnimationFrame(grow); });
}

let revealObserver = null;
function initReveals() {
  if (REDUCED_MOTION || typeof IntersectionObserver !== "function") return;
  revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
}
function collectReveals(root) {
  if (!revealObserver || !root) return;
  root.querySelectorAll("[data-reveal]:not(.in)").forEach(function (el) {
    if (el.dataset.revealBound) return;
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) { el.classList.add("in"); return; }
    el.dataset.revealBound = "1";
    el.classList.add("reveal");
    revealObserver.observe(el);
  });
}

/* --------------------------------------------------------------- data load -- */
async function getJson(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(url + " → HTTP " + res.status);
  return res.json();
}

async function loadData() {
  const manifest = await getJson("data/manifest.json");
  const registry = await getJson("data/models.json");
  const payloads = await Promise.all(
    manifest.benchmarks.map(function (b) { return getJson(b.file); })
  );
  state.manifest = manifest;
  state.benchIndex = {};
  manifest.benchmarks.forEach(function (b) { state.benchIndex[b.id] = b.index || 0; });
  const byId = {};
  manifest.benchmarks.forEach(function (b) { byId[b.id] = b; });
  state.displayOrder = DISPLAY_ORDER.filter(function (id) { return byId[id]; })
    .concat(manifest.benchmarks.map(function (b) { return b.id; }).filter(function (id) { return DISPLAY_ORDER.indexOf(id) === -1; }));
  state.order = manifest.benchmarks
    .slice()
    .sort(function (a, b) { return (a.index || 0) - (b.index || 0); })
    .map(function (b) { return b.id; });
  state.models = registry.models || {};
  payloads.forEach(function (p) { state.benches[p.id] = p; });
}

/* ------------------------------------------------------------- row helpers -- */
function benchRows(bench, view) {
  return view.rows;
}
function rowAccess(row) {
  if (row.access) return row.access;
  const m = state.models[row.id];
  return m ? m.access : null;
}
function visibleRows(bench, view) {
  const key = view.primary;
  const sortKey = state.sort.get(bench.id + ":" + view.id) || { key: key, dir: "desc" };
  let rows = view.rows.slice();

  if (state.access !== "all") {
    rows = rows.filter(function (r) {
      if (r.baseline) return false;
      return rowAccess(r) === state.access;
    });
  }
  const q = state.query.trim().toLowerCase();
  if (q) {
    rows = rows.filter(function (r) {
      const m = state.models[r.id];
      const hay = (r.name + " " + ((m && m.org) || "")).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  const baselines = rows.filter(function (r) { return r.baseline; });
  const ranked = rows.filter(function (r) { return !r.baseline; });
  ranked.sort(function (a, b) {
    let av = a.values[sortKey.key];
    let bv = b.values[sortKey.key];
    const aMissing = av === null || av === undefined;
    const bMissing = bv === null || bv === undefined;
    if (aMissing && bMissing) return a.name.localeCompare(b.name);
    if (aMissing) return 1;
    if (bMissing) return -1;
    return sortKey.dir === "asc" ? av - bv : bv - av;
  });
  return { ranked: ranked, baselines: baselines, sortKey: sortKey };
}
function columnMax(rows, key) {
  let max = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].baseline) continue; /* a human ceiling must not flatten the chart */
    const v = rows[i].values[key];
    if (typeof v === "number" && v > max) max = v;
  }
  return max;
}
/** min/max pair used for the in-cell bar (bars encode position inside the visible range). */
function columnRange(rows, key) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].baseline) continue;
    const v = rows[i].values[key];
    if (typeof v !== "number") continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!isFinite(min)) min = 0;
  if (!isFinite(max)) max = 0;
  return { min: min, max: max };
}
function scaleValue(v, range) {
  if (typeof v !== "number") return 0;
  const span = range.max - range.min;
  if (span <= 0) return 1;
  return Math.max(0.02, Math.min(1, (v - range.min) / span));
}
function groupsOf(columns) {
  const out = [];
  columns.forEach(function (c) {
    const g = c.group || "";
    const last = out[out.length - 1];
    if (last && last.label === g) last.span += 1;
    else out.push({ label: g, span: 1 });
  });
  return out;
}

/* ------------------------------------------------------------------- render -- */
function renderNav() {
  const m = state.manifest;
  const el = document.getElementById("nav-sync");
  el.textContent = "同步于 " + timeAgo(m.generatedAt);
  el.title = "最近同步：" + stamp(m.generatedAt);
  document.getElementById("repo-link").href = repoUrl();
  document.getElementById("footer-sync").textContent = "最近同步 " + stamp(m.generatedAt);
}

function repoUrl() {
  const m = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
  if (m) {
    const seg = location.pathname.split("/").filter(Boolean)[0];
    return seg ? "https://github.com/" + m[1] + "/" + seg : "https://github.com/" + m[1];
  }
  return SITE_REPO;
}

const ZH_NUM = { 4: "四", 5: "五", 6: "六", 7: "七", 8: "八", 9: "九", 10: "十", 11: "十一", 12: "十二" };

function renderHero() {
  const modelList = Object.keys(state.models).filter(function (k) { return !state.models[k].skip; });
  let rows = 0;
  let links = 0;
  state.manifest.benchmarks.forEach(function (b) {
    const bench = state.benches[b.id];
    bench.views.forEach(function (v) { rows += v.rows.length; });
  });
  modelList.forEach(function (k) {
    links += Object.keys(state.models[k].links || {}).length;
  });

  const names = state.manifest.benchmarks.map(function (b) { return b.name; });
  const lede = document.getElementById("hero-lede");
  if (lede) {
    const shown = names.slice(0, 4).join("、");
    lede.innerHTML =
      esc(shown) + (names.length > 4 ? " 等 " + names.length + " 个" : " " + names.length + " 个") +
      "榜单，每条成绩都来自官方发布，并为模型附上权重、代码与数据入口。";
  }
  const overviewTitle = document.getElementById("overview-title");
  if (overviewTitle) overviewTitle.textContent = (ZH_NUM[state.order.length] || state.order.length) + " 个方向，一张总览";

  const stats = [
    ["榜单", state.manifest.benchmarks.length, ""],
    ["模型", modelList.length, "个"],
    ["成绩条目", rows, "条"],
    ["已验证入口", links, "个"],
  ];
  const statsEl = document.getElementById("hero-stats");
  statsEl.innerHTML = stats
    .map(function (s, i) {
      return '<div data-reveal style="--i:' + i + '"><dt>' + s[0] + "</dt><dd>" +
        '<span data-count="' + s[1] + '">0</span><small>' + s[2] + "</small></dd></div>";
    })
    .join("");
  runMotion(statsEl);
  collectReveals(statsEl);

  document.getElementById("ticker").innerHTML = state.manifest.benchmarks
    .map(function (b) {
      const bench = state.benches[b.id];
      const view = bench.views[0];
      const top = b.top;
      if (!top) return "";
      const score = top.values[view.primary];
      return (
        '<div class="ticker__item"' + benchStyle(b.id) + '>' +
        '<p class="ticker__bench"><span class="bench-dot"></span>' + esc(b.name) + "</p>" +
        '<p class="ticker__model">' + esc(top.name) + "</p>" +
        '<p class="ticker__score">' + fmt(score, bench.views[0].digits) + " <span style=\"opacity:.5\">" + (view.primary === "avg" || view.primary === "avg_test" ? "Avg" : "Acc") + "</span></p>" +
        "</div>"
      );
    })
    .join("");
}

function renderOverview() {
  const grid = document.getElementById("overview-grid");
  const ordered = state.displayOrder.map(function (id) {
    return state.manifest.benchmarks.filter(function (b) { return b.id === id; })[0];
  }).filter(Boolean);
  grid.innerHTML = ordered
    .map(function (b, idx) {
      const bench = state.benches[b.id];
      const view = bench.views[0];
      const list = view.rows
        .filter(function (r) { return !r.baseline && typeof r.values[view.primary] === "number"; })
        .sort(function (a, b) { return b.values[view.primary] - a.values[view.primary]; });
      const allScores = view.rows
        .filter(function (r) { return !r.baseline && typeof r.values[view.primary] === "number"; })
        .map(function (r) { return r.values[view.primary]; });
      const lo = Math.min.apply(null, allScores);
      const hi = Math.max.apply(null, allScores);
      const span = hi - lo || 1;
      const ticks = view.rows
        .filter(function (r) { return !r.baseline && typeof r.values[view.primary] === "number"; })
        .map(function (r) {
          const left = 2 + ((r.values[view.primary] - lo) / span) * 94;
          const lead = list[0] && r.id === list[0].id;
          return '<span class="dist__tick' + (lead ? " dist__tick--lead" : "") + '" style="left:' + left.toFixed(2) + '%"></span>';
        })
        .join("");

      /* how far ahead is the leader? a number says more than three identical bars */
      const gap = list.length > 1 ? list[0].values[view.primary] - list[1].values[view.primary] : null;
      const total = view.rows.filter(function (r) { return !r.baseline; }).length;
      const footText = gap === null
        ? total + " 条成绩"
        : "+" + fmt(gap, view.digits) + " 领先第二名";
      return (
        '<a class="ov-card" href="#leaderboards" data-bench="' + esc(b.id) + '" data-reveal' + benchStyle(b.id, "--i:" + idx) + ' aria-current="' + (b.id === state.active) + '">' +
        '<div class="ov-card__top"><span class="ov-card__index">' + pad2(idx + 1) + '</span><span class="tag">' + esc(b.nameZh) + "</span></div>" +
        '<div><h3 class="ov-card__title">' + esc(b.name) + '</h3><p class="ov-card__tagline">' + esc(b.tagline) + "</p></div>" +
        '<div class="ov-card__top1"><b data-count="' + (list[0] ? list[0].values[view.primary] : 0) + '" data-digits="' + view.digits + '">0</b><span>' + esc(list[0] ? list[0].name : "") + "</span></div>" +
        '<div class="dist" aria-hidden="true">' + ticks + "</div>" +
        '<div class="dist__scale"><span>' + fmt(lo, view.digits) + "</span><span>全场分布 · " + allScores.length + " 个模型</span><span>" + fmt(hi, view.digits) + "</span></div>" +
        '<div class="ov-card__foot"><span>' + footText + ' · ' + total + " 条</span>" +
        '<svg class="ico" aria-hidden="true"><use href="#i-arrow"></use></svg></div>' +
        "</a>"
      );
    })
    .join("");

  runMotion(grid);
  collectReveals(grid);
}

/**
 * Daily-Omni publishes the same models under three input conditions. That is a
 * genuine third dimension, so it gets the one 3-D chart on the page.
 */
function renderAblation() {
  const host = document.getElementById("ablation");
  const bench = state.benches["daily-omni"];
  if (!host || !bench) return;
  const full = bench.views.filter(function (v) { return v.id === "omni-av"; })[0];
  const visual = bench.views.filter(function (v) { return v.id === "omni-visual"; })[0];
  const audio = bench.views.filter(function (v) { return v.id === "omni-audio"; })[0];
  if (!full || !visual || !audio) return;
  /* only models that actually appear under all three conditions can be compared */
  const visualById = {};
  visual.rows.forEach(function (r) { visualById[r.id] = r; });
  const audioById = {};
  audio.rows.forEach(function (r) { audioById[r.id] = r; });
  const top = full.rows
    .filter(function (r) {
      return !r.baseline &&
        typeof r.values[full.primary] === "number" &&
        visualById[r.id] && typeof visualById[r.id].values[visual.primary] === "number" &&
        audioById[r.id] && typeof audioById[r.id].values[audio.primary] === "number";
    })
    .slice(0, 5);
  const colors = ["var(--bench-1)", "var(--bench-2)", "var(--bench-3)"];
  const groups = top.map(function (r) {
    const inVisual = visualById[r.id];
    const inAudio = audioById[r.id];
    return {
      label: (function (n) {
        const s = n.replace(/\s*\(.*?\)\s*/g, " ").trim();
        return s.length > 18 ? s.slice(0, 11) + "…" + s.slice(-5) : s;
      })(r.name),
      values: [r.values[full.primary], inVisual ? inVisual.values[visual.primary] : null, inAudio ? inAudio.values[audio.primary] : null],
      colors: colors,
    };
  });
  host.innerHTML =
    '<figcaption class="figure-card__cap"><span class="figure-card__title">同一批模型，减去一种模态</span>' +
    '<span class="figure-card__sub">Daily-Omni · 全模态 / 仅视觉 / 仅音频</span></figcaption>' +
    iso3d(groups, {
      digits: 1,
      max: 100,
      aria: "Daily-Omni 前三模态条件的三维柱状对比",
      legend: [
        { label: "视觉 + 音频", color: colors[0] },
        { label: "仅视觉", color: colors[1] },
        { label: "仅音频", color: colors[2] },
      ],
    });
}

function renderTabs() {
  document.getElementById("bench-tabs").innerHTML = state.displayOrder.map(function (id) {
      return state.manifest.benchmarks.filter(function (b) { return b.id === id; })[0];
    }).filter(Boolean)
    .map(function (b) {
      const bench = state.benches[b.id];
      const rows = bench.views[0].rows.filter(function (r) { return !r.baseline; }).length;
      return (
        '<button class="tab" role="tab" data-bench-tab="' + esc(b.id) + '"' + benchStyle(b.id) + ' aria-selected="' + (b.id === state.active) + '" type="button">' +
        '<span class="tab__dot" aria-hidden="true"></span>' + esc(b.name) + "<i>" + rows + "</i></button>"
      );
    })
    .join("");
  Array.prototype.forEach.call(
    document.querySelectorAll(".ov-card"),
    function (card) { card.setAttribute("aria-current", String(card.getAttribute("data-bench") === state.active)); }
  );
}

/* ------------------------------------------------------------- leaderboard -- */
function currentBench() {
  return state.benches[state.active];
}
function currentView() {
  const bench = currentBench();
  let view = bench.views.filter(function (v) { return v.id === state.view; })[0];
  if (!view) view = bench.views[0];
  state.view = view.id;
  return view;
}

function renderPanelInner() {
  const bench = currentBench();
  const view = currentView();
  const panelKey = bench.id + ":" + view.id;
  const animateBars = state._lastPanelKey !== panelKey;
  state._lastPanelKey = panelKey;
  const panel = document.getElementById("bench-panel");
  const data = visibleRows(bench, view);
  const rows = data.ranked;
  const cols = view.columns;
  const primary = view.primary;
  const groups = groupsOf(cols);
  const sortKey = data.sortKey;
  const maxByCol = {};
  const rangeByCol = {};
  const primaryCol = cols.filter(function (c) { return c.key === primary; })[0];

  const rankedAll = view.rows.filter(function (r) { return !r.baseline; });
  cols.forEach(function (c) {
    maxByCol[c.key] = columnMax(rankedAll, c.key);
    rangeByCol[c.key] = columnRange(rankedAll, c.key);
  });

  const freshness = bench.freshness
    ? '<span class="tag tag--warn" title="' + esc(bench.freshness.note) + '">更新滞后</span>'
    : '<span class="tag tag--open"><svg class="ico" style="width:11px;height:11px" aria-hidden="true"><use href="#i-check"></use></svg>在线同步</span>';

  panel.style.setProperty("--bench", benchVar(bench.id));
  const head =
    '<div class="panel__head">' +
    "<div>" +
    '<h3 class="panel__title"><span class="bench-dot"></span>' + esc(bench.name) + ' <span class="tag tag--brand">' + esc(bench.nameZh) + "</span>" + freshness + "</h3>" +
    '<p class="panel__sub">' + esc(bench.description.split("。")[0]) + "。</p>" +
    "</div>" +
    '<div class="panel__meta">' +
    (bench.sources || [])
      .map(function (s) {
        return '<a class="tag" href="' + esc(s.url) + '" target="_blank" rel="noreferrer noopener">' + esc(s.label) + "</a>";
      })
      .join("") +
    "</div>" +
    "</div>";

  const viewChips = bench.views.length > 1
    ? '<div class="chips" role="group" aria-label="视图切换">' +
      bench.views
        .map(function (v) {
          return '<button class="chip" type="button" data-view="' + esc(v.id) + '" aria-pressed="' + (v.id === view.id) + '">' + esc(v.label) + "</button>";
        })
        .join("") +
      "</div>"
    : "";

  const toolbar =
    '<div class="panel__toolbar">' +
    '<label class="field"><svg class="ico" aria-hidden="true"><use href="#i-search"></use></svg>' +
    '<input type="search" id="bench-search" placeholder="筛选模型…" value="' + esc(state.query) + '" aria-label="在榜单内筛选模型"></label>' +
    '<div class="chips" role="group" aria-label="呈现方式">' +
    [["chart", "图表"], ["table", "表格"]]
      .map(function (pair) {
        return '<button class="chip" type="button" data-chart="' + pair[0] + '" aria-pressed="' + (state.chartMode === pair[0]) + '">' + pair[1] + "</button>";
      })
      .join("") +
    "</div>" +
    '<div class="chips" role="group" aria-label="按可见性筛选">' +
    [["all", "全部"], ["open", "开源"], ["closed", "闭源"]]
      .map(function (pair) {
        return '<button class="chip" type="button" data-access="' + pair[0] + '" aria-pressed="' + (state.access === pair[0]) + '">' + pair[1] + "</button>";
      })
      .join("") +
    "</div>" +
    viewChips +
    '<p class="toolbar__count">' + rows.length + " / " + view.rows.filter(function (r) { return !r.baseline; }).length + " 个模型</p>" +
    "</div>";

  /* grouped header */
  const groupRow = '<tr class="groups"><th></th><th></th>' +
    groups
      .map(function (g) {
        return '<th colspan="' + g.span + '">' + esc(g.label) + "</th>";
      })
      .join("") +
    "<th></th></tr>";

  const colRow = '<tr class="cols"><th scope="col">#</th><th scope="col">模型</th>' +
    cols
      .map(function (c, i) {
        const isSorted = sortKey.key === c.key;
        const mark = isSorted ? '<span class="sort-mark">' + (sortKey.dir === "desc" ? "↓" : "↑") + "</span>" : "";
        const groupStart = i === 0 || cols[i - 1].group !== c.group;
        const cls = ["sortable", c.key === primary ? "th-primary" : "", i > 3 && c.key !== primary ? "hide-sm" : "", c.key !== primary ? "hide-xs" : "", groupStart ? "grp-start" : ""].filter(Boolean).join(" ");
        const ariaSort = isSorted ? (sortKey.dir === "desc" ? "descending" : "ascending") : "none";
        return '<th scope="col" class="' + cls + '" aria-sort="' + ariaSort + '" title="' + esc(c.label) + '">' +
          '<button type="button" class="sort-btn" data-sort="' + esc(c.key) + '">' + esc(c.short || c.label) + mark + "</button></th>";
      })
      .join("") +
    "<th></th></tr>";

  /* ---- chart rendering: bars first, the table stays one click away ---- */
  const chartItems = rows.map(function (r) {
    return { label: r.name, value: r.values[primary] };
  }).filter(function (it) { return typeof it.value === "number"; });
  const openCount = rows.filter(function (r) { return rowAccess(r) === "open"; }).length;
  const closedCount = rows.filter(function (r) { return rowAccess(r) === "closed"; }).length;
  const donutBlock = (openCount || closedCount)
    ? '<div class="panel__split">' +
      donut([
        { label: "开源权重", value: openCount, color: "var(--bench)" },
        { label: "闭源 API", value: closedCount, color: "var(--bench-dark)" },
      ], { unit: "个模型", aria: "权限分布" }) +
      "</div>"
    : "";

  const chartBody =
    '<div class="chart-view">' +
    '<figure class="chart-figure">' +
    '<figcaption class="chart-figure__cap"><span>' + esc(primaryCol ? primaryCol.label : primary) + "</span><span>共 " + chartItems.length + " 个模型</span></figcaption>" +
    barRows(chartItems, { color: benchVar(bench.id), digits: view.digits }) +
    "</figure>" + donutBlock + "</div>";

  const body = rows
    .map(function (r, i) {
      const model = state.models[r.id] || {};
      const extra = r.extra || {};
      const org = extra.affiliation || model.org || "—";
      const params = extra.params || model.params || null;
      const access = rowAccess(r);
      const expanded = state.expanded.has(bench.id + ":" + view.id + ":" + r.id);
      const multi = (model.benchmarks || []).length > 1;

      let tds = "";
      cols.forEach(function (c, idx) {
        const v = r.values[c.key];
        const isMax = typeof v === "number" && v > 0 && Math.abs(v - maxByCol[c.key]) < 1e-9 && rows.length > 1;
        const groupStart = idx === 0 || cols[idx - 1].group !== c.group;
        const cls = [
          c.key === primary ? "num--primary" : "",
          isMax ? "is-best" : (v === null || v === undefined ? "is-dim" : ""),
          idx > 3 && c.key !== primary ? "hide-sm" : "",
          c.key !== primary ? "hide-xs" : "",
          groupStart ? "grp-start" : "",
        ].filter(Boolean).join(" ");
        const w = scaleValue(v, rangeByCol[c.key]);
        const attrs = c.key === primary
          ? (animateBars ? ' style="--w:0" data-wv="' + w.toFixed(4) + '"' : ' style="--w:' + w.toFixed(4) + '"')
          : "";
        const inner = c.key === primary
          ? '<span class="num__v">' + fmt(v, view.digits) + '</span><span class="num__bar" aria-hidden="true"></span>'
          : fmt(v, view.digits);
        tds += '<td class="' + cls + '"' + attrs + ">" + inner + "</td>";
      });

      const mainRow =
        '<tr class="lt__row' + (expanded ? " is-open" : "") + '" data-row="' + esc(r.id) + '" style="--i:' + Math.min(i, 14) + '">' +
        '<td class="lt__rank' + (i === 0 ? " is-top" : i < 3 ? " is-top3" : "") + '">' + (i + 1) + "</td>" +
        '<td class="lt__model"><span class="cell"><span class="org-mark">' + orgMark(org) + "</span>" +
        '<span style="min-width:0"><span class="lt__name">' + esc(r.name) +
        (multi ? '<span class="mini">×' + (model.benchmarks || []).length + "</span>" : "") +
        '</span><span class="lt__sub">' + esc(org) + (params ? " · " + esc(params) : "") + (extra.modality ? " · " + esc(extra.modality) : "") + "</span></span></span></td>" +
        tds +
        '<td><button class="row-toggle" type="button" data-row-toggle="' + esc(r.id) + '" aria-expanded="' + expanded + '" aria-label="展开 ' + esc(r.name) + ' 的详情"><svg class="ico" aria-hidden="true"><use href="#i-chevron"></use></svg></button></td>' +
        "</tr>";

      if (!expanded) return mainRow;

      const metricCells = cols
        .map(function (c) {
          const v = r.values[c.key];
          return (
            '<div class="metric"><span class="metric__k">' + esc(c.label) + "</span>" +
            '<span class="metric__v">' + fmt(v, view.digits) + "</span></div>"
          );
        })
        .join("");

      const otherBenches = (model.benchmarks || [])
        .filter(function (id) { return id !== bench.id; })
        .map(function (id) {
          const b2 = state.benches[id];
          const v2 = b2.views[0];
          const row2 = v2.rows.filter(function (x) { return x.id === r.id && !x.baseline; })[0];
          if (!row2) return "";
          return '<a class="bench-chip" href="#" data-jump="' + esc(id) + '">' + esc(b2.name) + " <b>" + fmt(row2.values[v2.primary], v2.digits) + "</b></a>";
        })
        .join("");

      const EXTRA_LABELS = {
        affiliation: "机构", params: "参数量", modality: "输入模态", kind: "模型类型",
        date: "发布日期", frames: "帧数", audio: "音频输入",
      };
      const extraRows = Object.keys(extra)
        .filter(function (k) { return k !== "upstreamLink" && extra[k] !== null && extra[k] !== undefined; })
        .map(function (k) {
          let value = extra[k];
          if (k === "audio") value = value === false ? "未使用音轨" : "使用音轨";
          const label = EXTRA_LABELS[k] || k;
          return '<div class="metric"><span class="metric__k">' + esc(label) + '</span><span class="metric__v">' + esc(value) + "</span></div>";
        })
        .join("");

      const radarAxes = cols.filter(function (c) { return c.key !== primary; });
      const radarValues = radarAxes.map(function (c) {
        const v = r.values[c.key];
        if (typeof v !== "number") return 0;
        const rng = rangeByCol[c.key];
        return rng.max > 0 ? Math.max(6, Math.min(100, (v / rng.max) * 100)) : 0;
      });
      const radarBlock = radarAxes.length >= 4
        ? '<div><p class="detail__label">能力形状</p>' + radar(
            [{ label: r.name, values: radarValues, color: benchVar(bench.id) }],
            radarAxes.map(function (c) { return c.short || c.label; }),
            { aria: r.name + " 能力雷达图" }
          ) + "</div>"
        : "";

      const detail =
        '<tr class="detail' + (expanded ? "" : "") + '"><td colspan="' + (cols.length + 3) + '">' +
        '<div class="detail__grid"><div>' +
        '<p class="detail__label">' + esc(view.label) + " · 全部指标</p>" +
        '<div class="metrics">' + metricCells + "</div>" +
        (model.note ? '<p class="detail__note" style="margin-top:16px">' + esc(model.note) + "</p>" : "") +
        "</div>" +
        '<div class="detail__side">' +
        radarBlock +
        '<div><p class="detail__label">模型入口</p><div class="link-row">' +
        (pillRow(model.links, false) || '<span class="detail__note">该模型暂无公开权重或仓库入口</span>') +
        "</div></div>" +
        (otherBenches ? '<div><p class="detail__label">其他榜单</p><div class="detail__bench">' + otherBenches + "</div></div>" : "") +
        '<div><p class="detail__label">官方榜位</p><p class="detail__note">#' + (r.rank || "—") + " · 主指标 " + esc(primaryCol ? primaryCol.label : primary) + "</p></div>" +
        (extraRows ? '<div><p class="detail__label">榜单标注</p><div class="metrics">' + extraRows + "</div></div>" : "") +
        "</div></div></td></tr>";

      return mainRow + detail;
    })
    .join("");

  const baselineRows = data.baselines
    .map(function (r) {
      let tds = "";
      cols.forEach(function (c, idx) {
        const groupStart = idx === 0 || cols[idx - 1].group !== c.group;
        const cls = [(c.key === primary ? "num--primary" : ""), (idx > 3 && c.key !== primary ? "hide-sm" : ""), (c.key !== primary ? "hide-xs" : ""), (groupStart ? "grp-start" : "")]
          .filter(Boolean).join(" ");
        tds += '<td class="' + cls + '">' + fmt(r.values[c.key], view.digits) + "</td>";
      });
      return (
        '<tr class="lt__row" data-row="' + esc(r.id) + '">' +
        '<td class="lt__rank">—</td>' +
        '<td class="lt__model"><span class="cell"><span class="org-mark">' + (r.baseline === "human" ? "人" : "随") + "</span>" +
        '<span><span class="lt__name">' + esc(r.name) + "</span>" +
        '<span class="lt__sub">' + (r.baseline === "human" ? "人类基线" : "随机 / 基线") + "</span></span></span></td>" +
        tds +
        "<td></td></tr>"
      );
    })
    .join("");

  const notes = (bench.notes || [])
    .map(function (n) { return "<li>" + esc(n) + "</li>"; })
    .join("");

  const foot =
    '<div class="panel__foot">' +
    '<div class="legend"><span>分数精度与官方一致</span><span class="dot"></span><span>高亮为该列最优</span>' +
    (bench.freshness ? '<span class="dot"></span><span class="warn">' + esc(bench.freshness.note) + "</span>" : "") +
    '<span class="dot"></span><span>同步 ' + stamp(bench.syncedAt) + "</span></div>" +
    (notes ? '<ul class="ticks panel__notes">' + notes + "</ul>" : "") +
    "</div>";

  const switched = animateBars && state._hasRenderedOnce;
  state._hasRenderedOnce = true;
  const mainBlock = state.chartMode === "chart"
    ? chartBody
    : '<div class="table-wrap"><table class="table lt"><thead>' + groupRow + colRow + "</thead><tbody>" + body + baselineRows + "</tbody></table></div>";
  panel.innerHTML = head + toolbar + mainBlock + foot;

  if (switched && !REDUCED_MOTION) {
    panel.classList.add("is-switching");
    setTimeout(function () { panel.classList.remove("is-switching"); }, 520);
  }
  runMotion(panel);
  collectReveals(panel);
}

/** Sorting, filtering and expanding all rebuild the table; a view transition
    cross-fades the old layout into the new one instead of swapping it. */
function renderPanel() {
  if (REDUCED_MOTION || typeof document.startViewTransition !== "function") {
    renderPanelInner();
    return;
  }
  document.startViewTransition(function () { renderPanelInner(); });
}

/* ----------------------------------------------------------------- models -- */
/**
 * The four upstream leaderboards disagree on how to spell the same model
 * ("Qwen2.5-Omni" vs "qwen2-5-omni-7b-instruct"). These pairs are the same
 * weights, so the library collapses them into one card; the leaderboard tables
 * keep their own spellings.
 */
const MERGE_INTO = {
  "qwen-2-5-omni": "qwen2-5-omni-7b-instruct",
  "qwen2-5-omni": "qwen2-5-omni-7b-instruct",
  "qwen2-5-omni-7b": "qwen2-5-omni-7b-instruct",
  "qwen2-5-omni-3b": "qwen2-5-omni-3b-instruct",
  "qwen2-5-vl-7b": "qwen2-5-vl-7b-instruct",
  "qwen2-audio": "qwen2-audio-instruct",
  "qwen2-vl": "qwen2-vl-chat",
  "qwen3-vl-8b": "qwen3-vl-8b-instruct",
  "qwen3-omni": "qwen3-omni-30b-a3b-instruct",
  "minicpm-o": "minicpm-o-2-6",
  "videollama-2": "videollama2-7b",
  "videollama2": "videollama2-7b",
  "kimi-audio": "kimi-audio-7b-instruct",
  "vita": "vita-1-5",
  "unified-io-2-l": "unifiedio2-large",
  "unified-io-2-xl": "unifiedio2-xlarge",
  "unified-io-2-xxl": "unifiedio2-xxlarge",
  "unifiedio2-large": "unified-io-2-l",
  "unifiedio2-xlarge": "unified-io-2-xl",
  "unifiedio2-xxlarge": "unified-io-2-xxl",
};

/**
 * Which benchmarks a model appears on. The primary table wins; a model that only
 * shows up in one of Daily-Omni's modality-ablation tables still gets a card, with
 * the view name surfaced in the chip tooltip.
 */
function modelBenchStats(slug) {
  const out = [];
  state.order.forEach(function (id) {
    const bench = state.benches[id];
    if (!bench) return;
    let hit = null;
    for (let i = 0; i < bench.views.length; i++) {
      const view = bench.views[i];
      const row = view.rows.filter(function (r) { return r.id === slug && !r.baseline; })[0];
      if (row && (i === 0 || !hit)) {
        hit = { view: view, row: row, isPrimary: i === 0 };
        if (i === 0) break;
      }
    }
    if (hit) {
      out.push({
        id: id,
        name: bench.name,
        viewId: hit.view.id,
        viewLabel: hit.isPrimary ? null : hit.view.label,
        score: hit.row.values[hit.view.primary],
        digits: hit.view.digits,
        rank: hit.row.rank,
        primary: hit.view.primary,
      });
    }
  });
  return out;
}

function modelGroupKey(slug) {
  const target = MERGE_INTO[slug];
  if (target && state.models[target]) return target;
  return slug;
}

function buildModelGroups() {
  const groups = new Map();
  Object.keys(state.models).forEach(function (slug) {
    const model = state.models[slug];
    if (model.skip) return;
    const benches = modelBenchStats(slug);
    if (!benches.length) return;
    const key = modelGroupKey(slug);
    let group = groups.get(key);
    if (!group) {
      group = { key: key, slugs: [], benches: [], links: {}, model: null };
      groups.set(key, group);
    }
    group.slugs.push(slug);
    group.benches = group.benches.concat(benches);
  });

  const list = [];
  groups.forEach(function (group) {
    const primary = state.models[group.key] || state.models[group.slugs[0]];
    const links = {};
    [group.key].concat(group.slugs).forEach(function (slug) {
      const l = (state.models[slug] || {}).links || {};
      Object.keys(l).forEach(function (k) { if (!links[k]) links[k] = l[k]; });
    });
    /* keep one entry per benchmark; prefer the primary table's score */
    const byBench = new Map();
    group.benches.forEach(function (b) {
      const prev = byBench.get(b.id);
      if (!prev || (b.viewLabel === null && prev.viewLabel !== null)) byBench.set(b.id, b);
    });
    list.push({
      key: group.key,
      model: primary,
      slugs: group.slugs,
      count: group.slugs.length,
      links: links,
      benches: Array.from(byBench.values()),
    });
  });
  return list;
}

function renderModels() {
  const q = state.modelQuery.trim().toLowerCase();
  const groups = buildModelGroups()
    .filter(function (g) {
      if (state.modelAccess !== "all") {
        const access = g.model.access || g.slugs.map(function (s) { return (state.models[s] || {}).access; }).filter(Boolean)[0];
        if (access !== state.modelAccess) return false;
      }
      if (!q) return true;
      const hay = (
        g.model.name + " " + (g.model.org || "") + " " +
        g.slugs.join(" ") + " " +
        g.benches.map(function (b) { return b.name; }).join(" ")
      ).toLowerCase();
      return hay.indexOf(q) !== -1;
    })
    .sort(function (a, b) {
      if (b.benches.length !== a.benches.length) return b.benches.length - a.benches.length;
      return a.model.name.localeCompare(b.model.name);
    });

  document.getElementById("model-count").textContent = "显示 " + groups.length + " 个模型";
  const grid = document.getElementById("models-grid");
  document.getElementById("models-empty").hidden = groups.length > 0;

  groups.forEach(function (g, i) { g.__idx = i; });
  grid.innerHTML = groups
    .map(function (g) {
      const m = g.model;
      const access = m.access || g.slugs.map(function (s) { return (state.models[s] || {}).access; }).filter(Boolean)[0];
      const chips = g.benches
        .map(function (b) {
          return (
            '<a class="bench-chip" href="#leaderboards" data-bench="' + esc(b.id) + '"' + benchStyle(b.id) + ' data-bench-view="' + esc(b.viewId) + '" title="' + esc(b.name) + (b.viewLabel ? "（" + esc(b.viewLabel) + "）" : "") + " · 第 " + b.rank + ' 名">' +
            '<span class="bench-dot"></span>' + esc(b.name) + " <b>" + fmt(b.score, b.digits) + "</b></a>"
          );
        })
        .join("");
      const order = ["hf", "modelscope", "github", "paper", "homepage"];
      const icons = {
        hf: ["i-hub", "HuggingFace"],
        modelscope: ["i-layers", "ModelScope"],
        github: ["i-github", "GitHub"],
        paper: ["i-paper", "arXiv 论文"],
        homepage: ["i-link", "官方主页"],
      };
      const shortLabels = { hf: "HuggingFace", modelscope: "ModelScope", github: "GitHub", paper: "arXiv", homepage: "主页" };
      const linkHtml = order
        .map(function (key) {
          const url = g.links[key];
          if (!url) return "";
          return '<a class="link-ico" href="' + esc(url) + '" target="_blank" rel="noreferrer noopener">' + shortLabels[key] + '</a>';
        })
        .join("");
      return (
        '<article class="model-card"' + (g.__idx < 12 ? ' data-reveal style="--i:' + g.__idx + '"' : "") + '>' +
        '<header class="model-card__head">' +
        '<span class="org-mark">' + orgMark(m.org) + "</span>" +
        '<div class="model-card__id"><h3 class="model-card__name">' + esc(m.name) + "</h3>" +
        '<p class="model-card__meta">' + esc(m.org || "未标注机构") + (m.params ? " · " + esc(m.params) : "") +
        (g.count > 1 ? ' <span class="mini-plural">' + g.count + " 个别名</span>" : "") + "</p></div>" +
        accessTag(access) +
        "</header>" +
        '<div class="model-card__benches">' + chips + "</div>" +
        '<footer class="model-card__links">' +
        (linkHtml || '<span class="model-card__none">暂无公开入口</span>') +
        "</footer></article>"
      );
    })
    .join("");
}

/* ---------------------------------------------------------------- sources -- */
function renderSources() {
  const rows = state.manifest.benchmarks
    .slice()
    .sort(function (a, b) { return (a.index || 0) - (b.index || 0); })
    .map(function (b) {
      const bench = state.benches[b.id];
      const src = (bench.sources || []).filter(function (s) { return s.type === "leaderboard" || s.type === "homepage"; })[0] || bench.sources[0];
      const upstream = bench.upstream || {};
      const adapter = upstream.adapter + (upstream.static ? "（静态）" : "");
      return (
        "<tr><td><strong>" + esc(bench.name) + '</strong><br><span class="mono" style="color:var(--ink-tertiary)">' + esc(bench.nameZh) + "</span></td>" +
        "<td>" + esc(bench.domain) + "</td>" +
        '<td><a href="' + esc(src ? src.url : "#") + '" target="_blank" rel="noreferrer noopener">' + esc(src ? src.url.replace(/^https?:\/\//, "") : "—") + "</a></td>" +
        '<td class="mono">' + esc(adapter) + "</td>" +
        '<td class="mono">' + esc(bench.asOf || "—") + "</td></tr>"
      );
    })
    .join("");
  document.getElementById("source-rows").innerHTML = rows;
}

/* ----------------------------------------------------------------- events -- */
function setActive(benchId, opts) {
  if (!state.benches[benchId]) return;
  state.active = benchId;
  const bench = currentBench();
  if (!opts || !opts.keepView) {
    const remembered = state.view && bench.views.some(function (v) { return v.id === state.view; });
    if (!remembered) state.view = bench.views[0].id;
  }
  state.view = bench.views.some(function (v) { return v.id === state.view; }) ? state.view : bench.views[0].id;
  state.query = "";
  state.access = "all";
  syncHash();
  renderTabs();
  renderPanel();
  renderOverview();
}

function syncHash() {
  const params = new URLSearchParams();
  params.set("bench", state.active);
  params.set("view", state.view || "");
  history.replaceState(null, "", "#" + params.toString());
}

function readHash() {
  const raw = (location.hash || "").replace(/^#/, "");
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const bench = params.get("bench");
  if (!bench || !state.benches[bench]) return null;
  const view = params.get("view");
  const b = state.benches[bench];
  return { bench: bench, view: b.views.some(function (v) { return v.id === view; }) ? view : b.views[0].id };
}

function bindEvents() {
  const panel = document.getElementById("bench-panel");

  document.getElementById("bench-tabs").addEventListener("click", function (e) {
    const tab = e.target.closest("[data-bench-tab]");
    if (tab) setActive(tab.getAttribute("data-bench-tab"));
  });

  document.addEventListener("click", function (e) {
    const jump = e.target.closest("[data-bench]");
    if (jump && jump.classList.contains("bench-chip")) {
      e.preventDefault();
      const id = jump.getAttribute("data-bench");
      const bench = state.benches[id];
      if (!bench) return;
      const wanted = jump.getAttribute("data-bench-view");
      state.view = bench.views.some(function (v) { return v.id === wanted; }) ? wanted : bench.views[0].id;
      setActive(id);
      document.getElementById("leaderboards").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  panel.addEventListener("click", function (e) {
    const th = e.target.closest("[data-sort]");
    if (th && panel.contains(th)) {
      const key = th.getAttribute("data-sort");
      const bench = currentBench();
      const view = currentView();
      const mapKey = bench.id + ":" + view.id;
      const cur = state.sort.get(mapKey) || { key: view.primary, dir: "desc" };
      if (cur.key === key) cur.dir = cur.dir === "desc" ? "asc" : "desc";
      else { cur.key = key; cur.dir = "desc"; }
      state.sort.set(mapKey, cur);
      renderPanel();
      return;
    }
    const toggle = e.target.closest("[data-row-toggle]");
    if (toggle) {
      const id = toggle.getAttribute("data-row-toggle");
      const key = state.active + ":" + state.view + ":" + id;
      if (state.expanded.has(key)) state.expanded.delete(key);
      else state.expanded.add(key);
      renderPanel();
      return;
    }
    const chartChip = e.target.closest("[data-chart]");
    if (chartChip) {
      state.chartMode = chartChip.getAttribute("data-chart");
      renderPanel();
      return;
    }
    const viewChip = e.target.closest("[data-view]");
    if (viewChip) {
      state.view = viewChip.getAttribute("data-view");
      state.query = "";
      syncHash();
      renderPanel();
      return;
    }
    const accessChip = e.target.closest("[data-access]");
    if (accessChip) {
      state.access = accessChip.getAttribute("data-access");
      renderPanel();
      return;
    }
    const row = e.target.closest("tr[data-row]");
    if (row && !e.target.closest("a") && !e.target.closest("button")) {
      const id = row.getAttribute("data-row");
      const key = state.active + ":" + state.view + ":" + id;
      if (state.expanded.has(key)) state.expanded.delete(key);
      else state.expanded.add(key);
      renderPanel();
    }
  });

  panel.addEventListener("input", function (e) {
    if (e.target.id === "bench-search") {
      state.query = e.target.value;
      renderPanel();
    }
  });

  const modelSearch = document.getElementById("model-search");
  modelSearch.addEventListener("input", function () {
    state.modelQuery = modelSearch.value;
    renderModels();
  });
  document.getElementById("model-filters").addEventListener("click", function (e) {
    const chip = e.target.closest("[data-model-access]");
    if (!chip) return;
    state.modelAccess = chip.getAttribute("data-model-access");
    Array.prototype.forEach.call(document.querySelectorAll("[data-model-access]"), function (c) {
      c.setAttribute("aria-pressed", String(c === chip));
    });
    renderModels();
  });

  /* the reference system is light-only, so there is no theme control any more */

  window.addEventListener("hashchange", function () {
    const h = readHash();
    if (h && (h.bench !== state.active || h.view !== state.view)) {
      setActive(h.bench, { keepView: true });
      state.view = h.view;
      renderPanel();
    }
  });
}

/* ------------------------------------------------------------------- boot -- */
async function init() {
  document.getElementById("model-filters").innerHTML = [["all", "全部"], ["open", "开源"], ["closed", "闭源"]]
    .map(function (p) {
      return '<button class="chip" type="button" data-model-access="' + p[0] + '" aria-pressed="' + (p[0] === "all") + '">' + p[1] + "</button>";
    })
    .join("");

  try {
    await loadData();
  } catch (err) {
    document.getElementById("bench-panel").innerHTML =
      '<p class="empty">数据加载失败：' + esc(err.message) + "<br>如果你在本地打开，请先启动静态服务器（<code>npm run serve</code>）。</p>";
    return;
  }

  const fromHash = readHash();
  const firstBench = state.order.filter(function (id) { return state.benches[id]; })[0];
  state.active = fromHash ? fromHash.bench : firstBench;
  state.view = fromHash ? fromHash.view : state.benches[state.active].views[0].id;

  initReveals();
  renderNav();
  renderHero();
  renderTabs();
  renderOverview();
  renderAblation();
  renderPanel();
  renderModels();
  renderSources();
  collectReveals(document);
  bindEvents();
  syncHash();
}

init();
