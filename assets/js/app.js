import { barRows, radar, donut, ring, curve, histogram, dotMatrix, dumbbell, topThree } from "./charts.js";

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
  modelPage: 1,
  modelPageSize: 20,
};

/* ------------------------------------------------------------------ utils -- */
/* ------------------------------------------------------------------ i18n -- */
/* English is the default. Chinese lives alongside under a `_zh` suffix, both in
   this table and in the data files (label / label_zh, notes / notes_zh, ...). */
const LANG_KEY = "omniboard-lang";
function initialLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "en" || q === "zh") return q;
  try { const saved = localStorage.getItem(LANG_KEY); if (saved === "en" || saved === "zh") return saved; } catch (e) { /* storage blocked */ }
  return "en";
}
let LANG = initialLang();
const isZh = function () { return LANG === "zh"; };

const STR = {
  justNow: "just now", justNow_zh: "刚刚",
  minsAgo: "{n} min ago", minsAgo_zh: "{n} 分钟前",
  hoursAgo: "{n} h ago", hoursAgo_zh: "{n} 小时前",
  daysAgo: "{n} d ago", daysAgo_zh: "{n} 天前",
  open: "Open", open_zh: "开源",
  closed: "Closed", closed_zh: "闭源",
  all: "All", all_zh: "全部",
  homepageLink: "Homepage", homepageLink_zh: "官方主页",
  homepageShort: "Home", homepageShort_zh: "主页",
  paperLink: "arXiv paper", paperLink_zh: "arXiv 论文",
  m_vision: "Vision", m_vision_zh: "视觉",
  m_audio: "Audio", m_audio_zh: "音频",
  m_text: "Text", m_text_zh: "文本",
  m_video: "Video", m_video_zh: "视频",
  m_space: "Spatial", m_space_zh: "空间",
  syncedAgo: "Synced {t}", syncedAgo_zh: "同步于 {t}",
  lastSync: "Last sync {t}", lastSync_zh: "最近同步 {t}",
  heroBoards: "Leader score per board", heroBoards_zh: "各榜榜首分数",
  heroBoardsCap: "Hover for the board · scale 0–100", heroBoardsCap_zh: "悬停查看榜单 · 纵轴 0–100",
  heroLede: "{names} and {more} more: {n} boards on one page. Every score comes from the official release, with weights, code and data linked for each model.",
  heroLede_zh: "{names} 等 {n} 个榜单，每条成绩都来自官方发布，并为模型附上权重、代码与数据入口。",
  overviewTitle: "{n} directions, one overview", overviewTitle_zh: "{n} 个方向，一张总览",
  statBoards: "Boards", statBoards_zh: "榜单",
  statModels: "Models", statModels_zh: "模型",
  statRows: "Score entries", statRows_zh: "成绩条目",
  statLinks: "Verified links", statLinks_zh: "已验证入口",
  unitModels: "", unitModels_zh: "个",
  unitRows: "", unitRows_zh: "条",
  leaderAria: "{b} leader {v}", leaderAria_zh: "{b} 榜首 {v}",
  onlyEntry: "Only entry", onlyEntry_zh: "唯一上榜",
  leadBy: "Leads #2 by <b>+{v}</b>", leadBy_zh: "领先第二名 <b>+{v}</b>",
  entriesN: "{n} entries", entriesN_zh: "{n} 条成绩",
  top3: "Top 3", top3_zh: "前三",
  curveAria: "{b} score by rank", curveAria_zh: "{b} 各名次分数曲线",
  rankSpan: "1 → {n}", rankSpan_zh: "1 → {n} 名",
  viewBoard: "View board", viewBoard_zh: "查看榜单",
  median: "Median {v}", median_zh: "中位 {v}",
  condAV: "Visual + audio", condAV_zh: "视觉 + 音频",
  condV: "Visual only", condV_zh: "仅视觉",
  condA: "Audio only", condA_zh: "仅音频",
  ablTitle: "Drop a modality, lose how much", ablTitle_zh: "少一种模态，掉多少分",
  ablSub: "Same models under three input conditions; a longer rail means a bigger drop", ablSub_zh: "同一批模型在三种输入条件下的得分，横线越长说明掉得越狠",
  ablAria: "Scores under three modality conditions", ablAria_zh: "三种模态条件的得分对比",
  lagging: "Lagging", lagging_zh: "更新滞后",
  liveSync: "Live sync", liveSync_zh: "在线同步",
  viewSwitch: "View", viewSwitch_zh: "视图切换",
  filterModels: "Filter models…", filterModels_zh: "筛选模型…",
  filterAria: "Filter models on this board", filterAria_zh: "在榜单内筛选模型",
  display: "Display", display_zh: "呈现方式",
  chart: "Chart", chart_zh: "图表",
  table: "Table", table_zh: "表格",
  accessFilter: "Filter by access", accessFilter_zh: "按可见性筛选",
  nModels: "{n} models", nModels_zh: "{n} 个模型",
  modelsUnit: "models", modelsUnit_zh: "个模型",
  model: "Model", model_zh: "模型",
  openWeights: "Open weights", openWeights_zh: "开源权重",
  closedApi: "Closed API", closedApi_zh: "闭源 API",
  accessAria: "Access split", accessAria_zh: "权限分布",
  rankCurve: "Rank curve", rankCurve_zh: "名次曲线",
  rankCurveHint: "How scores fall with rank", rankCurveHint_zh: "分数随名次的下滑",
  rankCurveAria: "Score by rank", rankCurveAria_zh: "名次与分数曲线",
  dist: "Distribution", dist_zh: "分数分布",
  distHint: "Models per score bin", distHint_zh: "各分数区间的模型数",
  totalModels: "{n} models", totalModels_zh: "共 {n} 个模型",
  expand: "Expand details for {m}", expand_zh: "展开 {m} 的详情",
  x_affiliation: "Affiliation", x_affiliation_zh: "机构",
  x_params: "Params", x_params_zh: "参数量",
  x_modality: "Input modality", x_modality_zh: "输入模态",
  x_kind: "Model type", x_kind_zh: "模型类型",
  x_date: "Release date", x_date_zh: "发布日期",
  x_frames: "Frames", x_frames_zh: "帧数",
  x_audio: "Audio input", x_audio_zh: "音频输入",
  noAudio: "No audio track", noAudio_zh: "未使用音轨",
  withAudio: "Uses audio track", withAudio_zh: "使用音轨",
  profile: "Skill profile", profile_zh: "能力形状",
  radarAria: "{m} skill radar", radarAria_zh: "{m} 能力雷达图",
  allMetrics: "{v} · all metrics", allMetrics_zh: "{v} · 全部指标",
  modelLinks: "Model links", modelLinks_zh: "模型入口",
  noLinks: "No public weights or repository for this model", noLinks_zh: "该模型暂无公开权重或仓库入口",
  otherBoards: "Other boards", otherBoards_zh: "其他榜单",
  officialRank: "Official rank", officialRank_zh: "官方榜位",
  primaryMetric: "primary metric {v}", primaryMetric_zh: "主指标 {v}",
  boardTags: "Board annotations", boardTags_zh: "榜单标注",
  humanMark: "H", humanMark_zh: "人",
  randomMark: "R", randomMark_zh: "随",
  humanBase: "Human baseline", humanBase_zh: "人类基线",
  randomBase: "Random / baseline", randomBase_zh: "随机 / 基线",
  precision: "Precision matches the official release", precision_zh: "分数精度与官方一致",
  bestHl: "Highlight = best in column", bestHl_zh: "高亮为该列最优",
  syncedAt: "Synced {t}", syncedAt_zh: "同步 {t}",
  matrixAria: "Most-listed models and their boards", matrixAria_zh: "上榜最多的模型与所在榜单",
  tileModels: "models", tileModels_zh: "个模型",
  tileMulti: "on 2+ boards", tileMulti_zh: "跨 2 个以上榜单",
  tileOrgs: "organisations", tileOrgs_zh: "家机构",
  matrixTitle: "Who shows up on several boards", matrixTitle_zh: "谁同时出现在多个榜单上",
  matrixHint: "The {n} most-listed models × {b} boards; a filled dot means the model has a score there.", matrixHint_zh: "上榜最多的 {n} 个模型 × {b} 个榜单，实心点表示该模型在该榜有成绩。",
  prev: "Previous", prev_zh: "上一页",
  next: "Next", next_zh: "下一页",
  pageOf: "Page {p} / {n} · {t} total", pageOf_zh: "第 {p} / {n} 页 · 共 {t} 个",
  rankN: "rank #{n}", rankN_zh: "第 {n} 名",
  aliases: "{n} aliases", aliases_zh: "{n} 个别名",
  noOrg: "Unlisted org", noOrg_zh: "未标注机构",
  noPublic: "No public links", noPublic_zh: "暂无公开入口",
  k_html: "HTML table", k_html_zh: "HTML 表格",
  k_json: "Official JSON", k_json_zh: "官方 JSON",
  k_js: "Page constant", k_js_zh: "页面常量",
  k_paper: "Paper table", k_paper_zh: "论文表格",
  autoSync: "Auto-sync", autoSync_zh: "自动同步",
  staticSnap: "Static snapshot", staticSnap_zh: "静态快照",
  srcDomain: "Domain", srcDomain_zh: "方向",
  srcDate: "Synced on", srcDate_zh: "同步日期",
  srcRows: "Rows", srcRows_zh: "细项",
  rowsN: "{n}", rowsN_zh: "{n} 条",
  srcSummary: "{n} sources · {a} auto-synced · {s} static", srcSummary_zh: "{n} 个来源 · {a} 个自动同步 · {s} 个静态快照",
  checking: "Checking for updates…", checking_zh: "正在检查更新…",
  livePill: "Live · data updated {t} · official boards fetched every 6 h", livePill_zh: "实时同步 · 数据更新于 {t} · 每 6 小时抓取官方榜单",
  updatedTo: "Boards updated to {t}", updatedTo_zh: "榜单已更新到 {t}",
  newData: "New data from the official boards", newData_zh: "官方榜单有新数据",
  refreshNow: "Refresh now", refreshNow_zh: "立即刷新",
  /* static page text, keyed from data-i18n / data-i18n-attr in index.html */
  s_skip: "Skip to main content", s_skip_zh: "跳到主内容",
  s_mainNav: "Main", s_mainNav_zh: "主导航",
  s_navOverview: "Overview", s_navOverview_zh: "总览",
  s_navBoards: "Boards", s_navBoards_zh: "榜单",
  s_navModels: "Models", s_navModels_zh: "模型",
  s_navMethod: "Method", s_navMethod_zh: "方法",
  s_source: "Source", s_source_zh: "源码",
  s_enter: "Open board", s_enter_zh: "进入看板",
  s_heroTitle: "Eight boards,<br>one <em>Atlas</em>.", s_heroTitle_zh: "八个榜单，<br>一册 <em>Atlas</em>。",
  s_ctaBoards: "View the boards", s_ctaBoards_zh: "查看榜单",
  s_ctaData: "Where the data comes from", s_ctaData_zh: "数据从哪来",
  s_aTop3: "Top three", s_aTop3_zh: "榜首前三名",
  s_aStats: "At a glance", s_aStats_zh: "看板概览",
  s_aBoards: "Leader score per board", s_aBoards_zh: "各榜单榜首分数",
  s_aTicker: "Current leader of each board", s_aTicker_zh: "各榜单当前第一名",
  s_ovDesc: "Entries, leaders and the spread of each board.", s_ovDesc_zh: "收录条目、榜首与全场分布。",
  s_aAbl: "Daily-Omni modality ablation", s_aAbl_zh: "Daily-Omni 模态消融对比",
  s_lbTitle: "Leaderboards", s_lbTitle_zh: "榜单",
  s_lbDesc: "Sorted by the primary metric; switch to the table for every metric.", s_lbDesc_zh: "默认按主指标降序；可切表格看全部指标。",
  s_aTabs: "Boards", s_aTabs_zh: "榜单切换",
  s_mdTitle: "Models", s_mdTitle_zh: "模型",
  s_mdDesc: "Find models by board count, organisation or name.", s_mdDesc_zh: "按上榜次数、机构或名称查找。",
  s_searchPh: "Search models, orgs or boards…", s_searchPh_zh: "搜索模型、机构或榜单…",
  s_searchAria: "Search models", s_searchAria_zh: "搜索模型",
  s_aAccess: "Filter by access", s_aAccess_zh: "按可见性筛选",
  s_noMatch: "No matching models. Try another keyword.", s_noMatch_zh: "没有匹配的模型，换个关键词试试。",
  s_aPager: "Model pages", s_aPager_zh: "模型分页",
  s_meTitle: "How the data gets here", s_meTitle_zh: "数据是怎么来的",
  s_meDesc: "Every score is taken from the official release; the scripts only carry it over.", s_meDesc_zh: "分数全部取自各基准的官方发布，脚本只做搬运。",
  s_n1Label: "Auto-sync", s_n1Label_zh: "自动同步",
  s_n1Title: "Eight adapters, each reading its own source", s_n1Title_zh: "八个适配器，各读各的源头",
  s_n1Body: "HTML tables (Daily-Omni, WorldSense, EmbSpatial-Bench), a page constant (TimeLens-Bench) and official JSON (MMAU, OmniBench, MMAU-Pro, OmniVideoBench).", s_n1Body_zh: "HTML 表格（Daily-Omni、WorldSense、EmbSpatial-Bench）、页面常量（TimeLens-Bench）、官方 JSON（MMAU、OmniBench、MMAU-Pro、OmniVideoBench）。",
  s_n1Link: "Sync pipeline", s_n1Link_zh: "同步流程",
  s_n2Label: "Link checks", s_n2Label_zh: "链接校验",
  s_n2Title: "Links are not guessed", s_n2Title_zh: "入口不靠猜",
  s_n2Body: "Official repositories are looked up by name, then each link is checked. A 404 never reaches the page, and the check reruns on every sync.", s_n2Body_zh: "先按名称检索官方仓库，再逐个做存在性校验；404 的链接不会进入页面，每次同步都重跑一遍。",
  s_n2Link: "Check rules", s_n2Link_zh: "校验规则",
  s_n3Label: "Scope", s_n3Label_zh: "口径",
  s_n3Title: "No composite score", s_n3Title_zh: "不造综合分",
  s_n3Body: "Benchmarks differ too much in task and difficulty. This board only ranks within a board and counts appearances; it never weights across boards.", s_n3Body_zh: "不同基准的任务与难度差异极大，本看板只提供同榜内排名与上榜数量，不做跨榜加权。",
  s_n3Link: "About scope", s_n3Link_zh: "口径说明",
  s_acLabel: "One note", s_acLabel_zh: "一次说明",
  s_acTitle: "Scores are carried over, not interpreted", s_acTitle_zh: "分数只做搬运，不做解释",
  s_acBody: "Precision matches the official release: no padding, no rounding. Baseline rows (random guess, human ceiling) stay at the bottom, and boards that lag behind are flagged on the page.", s_acBody_zh: "精度与官方一致，不补零、不四舍五入；基线行（随机猜测、人类上界）留在表尾；更新滞后的榜单一律在页面上明示。",
  s_srcTitle: "Upstream sources", s_srcTitle_zh: "上游来源",
  s_footNote: "An omni-modal leaderboard that only carries scores over. Scores belong to each benchmark's authors; model names and trademarks belong to their organisations.", s_footNote_zh: "一个只做搬运的全模态评测看板。分数版权归各基准作者所有，模型名称与商标归各机构所有。",
  s_footData: "Data sources", s_footData_zh: "数据来源",
  docTitle: "OmniBoard · Omni-modal Model Leaderboards", docTitle_zh: "OmniBoard · 全模态模型评测看板",
  langSwitch: "中文", langSwitch_zh: "EN",
  langSwitchAria: "切换到中文", langSwitchAria_zh: "Switch to English",
  loadFail: "Failed to load data: {e}<br>If you opened the file locally, start a static server first (<code>npm run serve</code>).",
  loadFail_zh: "数据加载失败：{e}<br>如果你在本地打开，请先启动静态服务器（<code>npm run serve</code>）。",
};
/** UI string in the current language; {name} placeholders are filled from vars. */
function t(key, vars) {
  let out = (isZh() && STR[key + "_zh"] != null) ? STR[key + "_zh"] : STR[key];
  if (out == null) out = key;
  if (vars) out = out.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
  return out;
}
/** A data field in the current language: obj.field_zh when Chinese is on and present. */
function L(obj, field) {
  if (!obj) return "";
  if (isZh() && obj[field + "_zh"] != null) return obj[field + "_zh"];
  return obj[field];
}
/** Swap the static markup into the current language. */
function applyStatic() {
  document.documentElement.lang = isZh() ? "zh-CN" : "en";
  document.title = t("docTitle");
  document.querySelectorAll("[data-i18n]").forEach(function (el) { el.innerHTML = t(el.getAttribute("data-i18n")); });
  document.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
    el.getAttribute("data-i18n-attr").split(",").forEach(function (pair) {
      const parts = pair.split(":");
      el.setAttribute(parts[0], t(parts[1]));
    });
  });
  const btn = document.getElementById("lang-toggle");
  if (btn) { btn.textContent = t("langSwitch"); btn.setAttribute("aria-label", t("langSwitchAria")); }
}
function setLang(next) {
  if (next === LANG) return;
  LANG = next;
  try { localStorage.setItem(LANG_KEY, LANG); } catch (e) { /* storage blocked */ }
  applyStatic();
  renderModelFilters();
  if (state.manifest) { renderAll(); renderLivePill(false); }
}
function firstSentence(text) {
  if (!text) return "";
  if (isZh()) { const i = text.indexOf("。"); return i >= 0 ? text.slice(0, i + 1) : text; }
  const m = text.match(/^.*?[.!?](\s|$)/);
  return m ? m[0].trim() : text;
}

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
  if (mins < 1) return t("justNow");
  if (mins < 60) return t("minsAgo", { n: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return t("hoursAgo", { n: hours });
  const days = Math.round(hours / 24);
  if (days < 30) return t("daysAgo", { n: days });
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
  if (access === "open") return '<span class="tag tag--open">' + t("open") + "</span>";
  if (access === "closed") return '<span class="tag tag--closed">' + t("closed") + "</span>";
  return "";
}

function pillRow(links, compact) {
  const order = ["hf", "modelscope", "github", "paper", "homepage"];
  const icons = {
    hf: ["i-hub", "HuggingFace"],
    modelscope: ["i-layers", "ModelScope"],
    github: ["i-github", "GitHub"],
    paper: ["i-paper", "arXiv"],
    homepage: ["i-link", t("homepageLink")],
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

/** Which modalities each board feeds in — drawn as glyphs on its card. */
const MODALITIES = {
  "daily-omni": ["vision", "audio", "text"],
  timelens: ["video", "text"],
  mmau: ["audio", "text"],
  embspatial: ["vision", "space", "text"],
  worldsense: ["vision", "audio"],
  omnibench: ["vision", "audio", "text"],
  "mmau-pro": ["audio", "text"],
  omnivideobench: ["video", "audio"],
};
const MODALITY_GLYPH = {
  vision: '<path d="M3 12s3.4-6 9-6 9 6 9 6-3.4 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="2.6"/>',
  audio: '<path d="M4 14v-4M8 17V7M12 19V5M16 16V8M20 13v-2"/>',
  text: '<path d="M5 7h14M5 12h10M5 17h7"/>',
  video: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 12 6-3.5v7L15 12Z"/>',
  space: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="M12 12 4 7.5M12 12l8-4.5M12 12v9"/>',
};
function modalityGlyphs(id) {
  const list = MODALITIES[id] || [];
  return list
    .map(function (m) {
      return '<span class="modality"><svg viewBox="0 0 24 24" aria-hidden="true">' +
        MODALITY_GLYPH[m] + "</svg><em>" + t("m_" + m) + "</em></span>";
    })
    .join("");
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
    root.querySelectorAll("[data-h]").forEach(function (el) { el.style.height = el.getAttribute("data-h") + "%"; });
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

async function loadData(bust) {
  /* a bust token sidesteps the Pages CDN cache when a live refresh pulls new data */
  const q = bust ? "?t=" + bust : "";
  const manifest = await getJson("data/manifest.json" + q);
  const registry = await getJson("data/models.json" + q);
  const payloads = await Promise.all(
    manifest.benchmarks.map(function (b) { return getJson(b.file + q); })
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
    const g = L(c, "group") || "";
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
  el.textContent = t("syncedAgo", { t: timeAgo(m.generatedAt) });
  el.title = t("lastSync", { t: stamp(m.generatedAt) });
  document.getElementById("repo-link").href = repoUrl();
  document.getElementById("footer-sync").textContent = t("lastSync", { t: stamp(m.generatedAt) });
}

function repoUrl() {
  const m = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
  if (m) {
    const seg = location.pathname.split("/").filter(Boolean)[0];
    return seg ? "https://github.com/" + m[1] + "/" + seg : "https://github.com/" + m[1];
  }
  return SITE_REPO;
}

/** Ranked, non-baseline rows of a board's default view. */
function leaders(id) {
  const bench = state.benches[id];
  const view = bench.views[0];
  const key = view.primary;
  return {
    view: view,
    rows: view.rows
      .filter(function (r) { return !r.baseline && typeof r.values[key] === "number"; })
      .sort(function (a, b) { return b.values[key] - a.values[key]; }),
  };
}

/** Hero fragments are drawn from the data, so they can never go stale. */
function renderHeroArtifacts() {
  const firstId = state.displayOrder[0];
  const topEl = document.getElementById("hero-top");
  if (topEl && firstId) {
    const l = leaders(firstId);
    const meta = state.manifest.benchmarks.filter(function (b) { return b.id === firstId; })[0] || {};
    topEl.setAttribute("style", "--bench:" + benchVar(firstId));
    topEl.innerHTML =
      '<p class="artifact__label"><span class="bench-dot"></span>' + esc(meta.name || firstId) + " · Top 3</p>" +
      '<ol class="mini-list">' +
      l.rows.slice(0, 3).map(function (r, i) {
        return '<li><span class="mini-list__rank' + (i === 0 ? " is-lead" : "") + '">' + (i + 1) + "</span>" +
          '<span class="mini-list__name" title="' + esc(r.name) + '">' + esc(r.name) + "</span>" +
          '<span class="mini-list__val">' + fmt(r.values[l.view.primary], l.view.digits) + "</span></li>";
      }).join("") +
      "</ol>";
  }
  const boardsEl = document.getElementById("hero-boards");
  if (boardsEl) {
    const items = state.displayOrder.map(function (id) {
      const l = leaders(id);
      const meta = state.manifest.benchmarks.filter(function (b) { return b.id === id; })[0] || {};
      const v = l.rows[0] ? l.rows[0].values[l.view.primary] : null;
      return { id: id, name: meta.name || id, v: v };
    }).filter(function (x) { return typeof x.v === "number"; });
    boardsEl.innerHTML =
      '<p class="artifact__label">' + t("heroBoards") + "</p>" +
      '<ul class="spark-cols" role="list">' +
      items.map(function (x) {
        return '<li' + benchStyle(x.id) + ' title="' + esc(x.name) + " · " + x.v + '">' +
          '<span class="spark-cols__bar" data-h="' + Math.max(4, Math.min(100, x.v)).toFixed(1) + '" style="height:0"></span>' +
          '<span class="spark-cols__val">' + Math.round(x.v) + "</span></li>";
      }).join("") +
      "</ul>" +
      '<p class="artifact__caption">' + t("heroBoardsCap") + "</p>";
    runMotion(boardsEl);
  }
}

const EN_NUM = { 4: "Four", 5: "Five", 6: "Six", 7: "Seven", 8: "Eight", 9: "Nine", 10: "Ten", 11: "Eleven", 12: "Twelve" };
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
    const shown = names.slice(0, 4).join(isZh() ? "、" : ", ");
    lede.innerHTML = esc(t("heroLede", { names: shown, more: Math.max(0, names.length - 4), n: names.length }));
  }
  const overviewTitle = document.getElementById("overview-title");
  if (overviewTitle) overviewTitle.textContent = t("overviewTitle", { n: isZh() ? (ZH_NUM[state.order.length] || state.order.length) : (EN_NUM[state.order.length] || state.order.length) });

  const stats = [
    [t("statBoards"), state.manifest.benchmarks.length, ""],
    [t("statModels"), modelList.length, t("unitModels")],
    [t("statRows"), rows, t("unitRows")],
    [t("statLinks"), links, t("unitModels")],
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

  renderHeroArtifacts();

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
      const key = view.primary;
      const ranked = view.rows
        .filter(function (r) { return !r.baseline && typeof r.values[key] === "number"; })
        .sort(function (a, b2) { return b2.values[key] - a.values[key]; });
      const scores = ranked.map(function (r) { return r.values[key]; });
      const lead = ranked[0];
      const gap = ranked.length > 1 ? lead.values[key] - ranked[1].values[key] : null;
      const total = view.rows.filter(function (r) { return !r.baseline; }).length;
      const metric = L(view.columns.filter(function (c) { return c.key === key; })[0] || {}, "short") || key;

      return (
        '<article class="bench-card" data-bench-id="' + esc(b.id) + '" data-reveal' + benchStyle(b.id, "--i:" + idx) + ' aria-current="' + (b.id === state.active) + '">' +
        '<header class="bench-card__head">' +
          '<span class="bench-card__dot"></span>' +
          '<h3 class="bench-card__name">' + esc(b.name) + "</h3>" +
          '<span class="bench-card__zh">' + esc(L(b, "category")) + "</span>" +
        "</header>" +

        '<div class="bench-card__main">' +
          '<div class="bench-card__ring">' +
            ring(lead.values[key], { aria: t("leaderAria", { b: b.name, v: fmt(lead.values[key], view.digits) }) }) +
          "</div>" +
          '<div class="bench-card__meta">' +
            '<p class="bench-card__leader" title="' + esc(lead.name) + '">' + esc(lead.name) + "</p>" +
            '<p class="bench-card__delta">' +
              (gap === null ? t("onlyEntry") : t("leadBy", { v: fmt(gap, view.digits) })) +
            "</p>" +
            '<p class="bench-card__unit">' + esc(metric) + " · " + t("entriesN", { n: total }) + "</p>" +
          "</div>" +
          '<div class="bench-card__top3">' +
            '<p class="bench-card__top3-cap">' + t("top3") + "</p>" +
            topThree(ranked.slice(0, 3).map(function (r) { return { label: r.name, value: r.values[key] }; }), { digits: view.digits }) +
          "</div>" +
        "</div>" +

        '<div class="bench-card__curve">' + curve(scores, { aria: t("curveAria", { b: b.name }) }) +
          '<span class="bench-card__curve-cap">' + t("rankSpan", { n: total }) + "</span></div>" +

        '<div class="bench-card__glyphs">' + modalityGlyphs(b.id) + "</div>" +

        '<footer class="bench-card__foot">' +
          '<a class="text-link bench-card__go" href="#leaderboards" data-bench="' + esc(b.id) + '">' + t("viewBoard") + '<span aria-hidden="true">→</span></a>' +
          '<span class="bench-card__avg">' + t("median", { v: fmt(scores.length ? scores[Math.floor(scores.length / 2)] : 0, view.digits) }) + "</span>" +
        "</footer>" +
        "</article>"
      );
    })
    .join("");

  runMotion(grid);
  collectReveals(grid);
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
        return s.length > 24 ? s.slice(0, 15) + "…" + s.slice(-6) : s;
      })(r.name),
      values: [r.values[full.primary], inVisual.values[visual.primary], inAudio.values[audio.primary]],
      colors: colors,
    };
  });

  const legend = [
    { label: t("condAV"), color: colors[0] },
    { label: t("condV"), color: colors[1] },
    { label: t("condA"), color: colors[2] },
  ];
  host.innerHTML =
    '<figcaption class="figure-card__cap"><div>' +
      '<span class="figure-card__title">' + t("ablTitle") + "</span>" +
      '<span class="figure-card__sub">' + t("ablSub") + "</span>" +
    "</div>" +
    '<ul class="figure-card__legend">' + legend.map(function (l) {
      return '<li><span style="background:' + l.color + '"></span>' + esc(l.label) + "</li>";
    }).join("") + "</ul></figcaption>" +
    dumbbell(groups, { digits: 1, max: 100, colors: colors, legend: legend, labelW: 196, width: 940, aria: t("ablAria") });
}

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
    ? '<span class="tag tag--warn" title="' + esc(L(bench.freshness, "note")) + '">' + t("lagging") + "</span>"
    : '<span class="tag tag--open"><svg class="ico" style="width:11px;height:11px" aria-hidden="true"><use href="#i-check"></use></svg>' + t("liveSync") + "</span>";

  panel.style.setProperty("--bench", benchVar(bench.id));
  const head =
    '<div class="panel__head">' +
    "<div>" +
    '<h3 class="panel__title"><span class="bench-dot"></span>' + esc(bench.name) + ' <span class="tag tag--brand">' + esc(L(bench, "category")) + "</span>" + freshness + "</h3>" +
    '<p class="panel__sub">' + esc(firstSentence(L(bench, "description"))) + "</p>" +
    "</div>" +
    '<div class="panel__meta">' +
    (bench.sources || [])
      .map(function (s) {
        return '<a class="tag" href="' + esc(s.url) + '" target="_blank" rel="noreferrer noopener">' + esc(L(s, "label")) + "</a>";
      })
      .join("") +
    "</div>" +
    "</div>";

  const viewChips = bench.views.length > 1
    ? '<div class="chips" role="group" aria-label="' + t("viewSwitch") + '">' +
      bench.views
        .map(function (v) {
          return '<button class="chip" type="button" data-view="' + esc(v.id) + '" aria-pressed="' + (v.id === view.id) + '">' + esc(L(v, "label")) + "</button>";
        })
        .join("") +
      "</div>"
    : "";

  const toolbar =
    '<div class="panel__toolbar">' +
    '<label class="field"><svg class="ico" aria-hidden="true"><use href="#i-search"></use></svg>' +
    '<input type="search" id="bench-search" placeholder="' + t("filterModels") + '" value="' + esc(state.query) + '" aria-label="' + t("filterAria") + '"></label>' +
    '<div class="chips" role="group" aria-label="' + t("display") + '">' +
    [["chart", t("chart")], ["table", t("table")]]
      .map(function (pair) {
        return '<button class="chip" type="button" data-chart="' + pair[0] + '" aria-pressed="' + (state.chartMode === pair[0]) + '">' + pair[1] + "</button>";
      })
      .join("") +
    "</div>" +
    '<div class="chips" role="group" aria-label="' + t("accessFilter") + '">' +
    [["all", t("all")], ["open", t("open")], ["closed", t("closed")]]
      .map(function (pair) {
        return '<button class="chip" type="button" data-access="' + pair[0] + '" aria-pressed="' + (state.access === pair[0]) + '">' + pair[1] + "</button>";
      })
      .join("") +
    "</div>" +
    viewChips +
    '<p class="toolbar__count">' + t("nModels", { n: rows.length + " / " + view.rows.filter(function (r) { return !r.baseline; }).length }) + "</p>" +
    "</div>";

  /* grouped header */
  const groupRow = '<tr class="groups"><th></th><th></th>' +
    groups
      .map(function (g) {
        return '<th colspan="' + g.span + '">' + esc(g.label) + "</th>";
      })
      .join("") +
    "<th></th></tr>";

  const colRow = '<tr class="cols"><th scope="col">#</th><th scope="col">' + t("model") + "</th>" +
    cols
      .map(function (c, i) {
        const isSorted = sortKey.key === c.key;
        const mark = isSorted ? '<span class="sort-mark">' + (sortKey.dir === "desc" ? "↓" : "↑") + "</span>" : "";
        const groupStart = i === 0 || cols[i - 1].group !== c.group;
        const cls = ["sortable", c.key === primary ? "th-primary" : "", i > 3 && c.key !== primary ? "hide-sm" : "", c.key !== primary ? "hide-xs" : "", groupStart ? "grp-start" : ""].filter(Boolean).join(" ");
        const ariaSort = isSorted ? (sortKey.dir === "desc" ? "descending" : "ascending") : "none";
        return '<th scope="col" class="' + cls + '" aria-sort="' + ariaSort + '" title="' + esc(L(c, "label")) + '">' +
          '<button type="button" class="sort-btn" data-sort="' + esc(c.key) + '">' + esc(L(c, "short") || L(c, "label")) + mark + "</button></th>";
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
        { label: t("openWeights"), value: openCount, color: "var(--bench)" },
        { label: t("closedApi"), value: closedCount, color: "var(--bench-dark)" },
      ], { unit: t("modelsUnit"), aria: t("accessAria") }) +
      "</div>"
    : "";

  const values = chartItems.map(function (it) { return it.value; });
  const rail =
    '<aside class="chart-rail">' +
      '<section class="rail-card">' +
        '<h4 class="rail-card__title">' + t("rankCurve") + "</h4>" +
        '<p class="rail-card__hint">' + t("rankCurveHint") + "</p>" +
        curve(values, { width: 240, height: 72, aria: t("rankCurveAria") }) +
      "</section>" +
      '<section class="rail-card">' +
        '<h4 class="rail-card__title">' + t("dist") + "</h4>" +
        '<p class="rail-card__hint">' + t("distHint") + "</p>" +
        histogram(values, { bins: 9, digits: view.digits, unit: t("modelsUnit") }) +
      "</section>" +
      (donutBlock ? '<section class="rail-card rail-card--split">' + donutBlock + "</section>" : "") +
    "</aside>";

  const chartBody =
    '<div class="chart-view">' +
    '<figure class="chart-figure">' +
    '<figcaption class="chart-figure__cap"><span>' + esc(primaryCol ? L(primaryCol, "label") : primary) + "</span><span>" + t("totalModels", { n: chartItems.length }) + "</span></figcaption>" +
    barRows(chartItems, { color: benchVar(bench.id), digits: view.digits }) +
    "</figure>" + rail + "</div>";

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
        '<td><button class="row-toggle" type="button" data-row-toggle="' + esc(r.id) + '" aria-expanded="' + expanded + '" aria-label="' + esc(t("expand", { m: r.name })) + '"><svg class="ico" aria-hidden="true"><use href="#i-chevron"></use></svg></button></td>' +
        "</tr>";

      if (!expanded) return mainRow;

      const metricCells = cols
        .map(function (c) {
          const v = r.values[c.key];
          return (
            '<div class="metric"><span class="metric__k">' + esc(L(c, "label")) + "</span>" +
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
        affiliation: t("x_affiliation"), params: t("x_params"), modality: t("x_modality"), kind: t("x_kind"),
        date: t("x_date"), frames: t("x_frames"), audio: t("x_audio"),
      };
      const extraRows = Object.keys(extra)
        .filter(function (k) { return k !== "upstreamLink" && extra[k] !== null && extra[k] !== undefined; })
        .map(function (k) {
          let value = extra[k];
          if (k === "audio") value = value === false ? t("noAudio") : t("withAudio");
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
        ? '<div><p class="detail__label">' + t("profile") + "</p>" + radar(
            [{ label: r.name, values: radarValues, color: benchVar(bench.id) }],
            radarAxes.map(function (c) { return L(c, "short") || L(c, "label"); }),
            { aria: t("radarAria", { m: r.name }) }
          ) + "</div>"
        : "";

      const detail =
        '<tr class="detail' + (expanded ? "" : "") + '"><td colspan="' + (cols.length + 3) + '">' +
        '<div class="detail__grid"><div>' +
        '<p class="detail__label">' + esc(t("allMetrics", { v: L(view, "label") })) + "</p>" +
        '<div class="metrics">' + metricCells + "</div>" +
        (model.note ? '<p class="detail__note" style="margin-top:16px">' + esc(L(model, "note")) + "</p>" : "") +
        "</div>" +
        '<div class="detail__side">' +
        radarBlock +
        '<div><p class="detail__label">' + t("modelLinks") + '</p><div class="link-row">' +
        (pillRow(model.links, false) || '<span class="detail__note">' + t("noLinks") + "</span>") +
        "</div></div>" +
        (otherBenches ? '<div><p class="detail__label">' + t("otherBoards") + '</p><div class="detail__bench">' + otherBenches + "</div></div>" : "") +
        '<div><p class="detail__label">' + t("officialRank") + '</p><p class="detail__note">#' + (r.rank || "—") + " · " + esc(t("primaryMetric", { v: primaryCol ? L(primaryCol, "label") : primary })) + "</p></div>" +
        (extraRows ? '<div><p class="detail__label">' + t("boardTags") + '</p><div class="metrics">' + extraRows + "</div></div>" : "") +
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
        '<td class="lt__model"><span class="cell"><span class="org-mark">' + (r.baseline === "human" ? t("humanMark") : t("randomMark")) + "</span>" +
        '<span><span class="lt__name">' + esc(r.name) + "</span>" +
        '<span class="lt__sub">' + (r.baseline === "human" ? t("humanBase") : t("randomBase")) + "</span></span></span></td>" +
        tds +
        "<td></td></tr>"
      );
    })
    .join("");

  const notes = (L(bench, "notes") || [])
    .map(function (n) { return "<li>" + esc(n) + "</li>"; })
    .join("");

  const foot =
    '<div class="panel__foot">' +
    '<div class="legend"><span>' + t("precision") + '</span><span class="dot"></span><span>' + t("bestHl") + "</span>" +
    (bench.freshness ? '<span class="dot"></span><span class="warn">' + esc(L(bench.freshness, "note")) + "</span>" : "") +
    '<span class="dot"></span><span>' + t("syncedAt", { t: stamp(bench.syncedAt) }) + "</span></div>" +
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
        viewLabel: hit.isPrimary ? null : L(hit.view, "label"),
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

/** Insight block above the model index: totals, coverage matrix, group counts. */
function renderModelAnalysis() {
  const host = document.getElementById("model-analysis");
  if (!host) return;
  const groups = buildModelGroups();
  const orgs = {};
  groups.forEach(function (g) { (g.model.org || []).toString().split(" / ").forEach(function (o) { if (o) orgs[o] = (orgs[o] || 0) + 1; }); });
  const multi = groups.filter(function (g) { return g.benches.length > 1; }).length;
  const top = groups.slice().sort(function (a, b) { return b.benches.length - a.benches.length; }).slice(0, 14);

  const cols = state.displayOrder.map(function (id) {
    const b = { id: id, short: (state.manifest.benchmarks.filter(function (x) { return x.id === id; })[0] || {}).name || id, color: benchVar(id) };
    return b;
  });
  const has = function (g, c) { return g.benches.some(function (b) { return b.id === c.id; }); };
  const matrix = dotMatrix(
    top.map(function (g) {
      const n = g.model.name || "";
      return { name: n.length > 26 ? n.slice(0, 25) + "…" : n, full: n, group: g };
    }),
    cols,
    function (r, c) { return has(r.group, c); },
    { aria: t("matrixAria"), cell: 58, rowH: 30, labelW: 230, headH: 104 }
  );

  host.innerHTML =
    '<div class="analysis-grid">' +
    '<div class="analysis-tiles">' +
      '<div class="analysis-tile"><b>' + groups.length + '</b><span>' + t("tileModels") + "</span></div>" +
      '<div class="analysis-tile"><b>' + multi + '</b><span>' + t("tileMulti") + "</span></div>" +
      '<div class="analysis-tile"><b>' + Object.keys(orgs).length + '</b><span>' + t("tileOrgs") + "</span></div>" +
    "</div>" +
    '<div class="analysis-matrix">' +
      '<h3 class="analysis-matrix__title">' + t("matrixTitle") + "</h3>" +
      '<p class="analysis-matrix__hint">' + t("matrixHint", { n: top.length, b: cols.length }) + "</p>" +
      '<div class="dm-scroll">' + matrix + "</div>" +
    "</div></div>";
  /* clicking a matrix row filters the index to that model */
  host.querySelectorAll(".dm__row-hit").forEach(function (hit) {
    hit.addEventListener("click", function () {
      const name = hit.getAttribute("data-name") || "";
      state.modelQuery = name;
      const input = document.getElementById("model-search");
      if (input) input.value = name;
      renderModels();
    });
  });
}

function renderPager(pageCount) {
  const host = document.getElementById("model-pager");
  if (!host) return;
  if (pageCount <= 1) { host.innerHTML = ""; return; }
  const page = state.modelPage;
  const btn = function (n, label, disabled, active) {
    return '<button class="pager__btn' + (active ? " is-active" : "") + '" type="button" data-page="' + n + '"' +
      (disabled ? " disabled" : "") + ' aria-current="' + (active ? "page" : "false") + '">' + label + "</button>";
  };
  let nums = "";
  for (let i = 1; i <= pageCount; i++) {
    if (i === 1 || i === pageCount || Math.abs(i - page) <= 1) nums += btn(i, String(i), false, i === page);
    else if (Math.abs(i - page) === 2) nums += '<span class="pager__gap">…</span>';
  }
  host.innerHTML =
    '<div class="pager">' +
    btn(page - 1, t("prev"), page === 1) + nums + btn(page + 1, t("next"), page === pageCount) +
    "</div>";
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

  const pageSize = state.modelPageSize;
  const pageCount = Math.max(1, Math.ceil(groups.length / pageSize));
  if (state.modelPage > pageCount) state.modelPage = pageCount;
  const pageItems = groups.slice((state.modelPage - 1) * pageSize, state.modelPage * pageSize);

  document.getElementById("model-count").textContent =
    t("pageOf", { p: state.modelPage, n: pageCount, t: groups.length });
  renderModelAnalysis();
  renderPager(pageCount);
  const grid = document.getElementById("models-grid");
  document.getElementById("models-empty").hidden = groups.length > 0;

  groups.forEach(function (g, i) { g.__idx = i; });
  grid.innerHTML = pageItems
    .map(function (g) {
      const m = g.model;
      const access = m.access || g.slugs.map(function (s) { return (state.models[s] || {}).access; }).filter(Boolean)[0];
      const chips = g.benches
        .map(function (b) {
          return (
            '<a class="bench-chip" href="#leaderboards" data-bench="' + esc(b.id) + '"' + benchStyle(b.id) + ' data-bench-view="' + esc(b.viewId) + '" title="' + esc(b.name) + (b.viewLabel ? " (" + esc(b.viewLabel) + ")" : "") + " · " + t("rankN", { n: b.rank }) + '">' +
            '<span class="bench-dot"></span>' + esc(b.name) + " <b>" + fmt(b.score, b.digits) + "</b></a>"
          );
        })
        .join("");
      const order = ["hf", "modelscope", "github", "paper", "homepage"];
      const icons = {
        hf: ["i-hub", "HuggingFace"],
        modelscope: ["i-layers", "ModelScope"],
        github: ["i-github", "GitHub"],
        paper: ["i-paper", t("paperLink")],
        homepage: ["i-link", t("homepageLink")],
      };
      const shortLabels = { hf: "HuggingFace", modelscope: "ModelScope", github: "GitHub", paper: "arXiv", homepage: t("homepageShort") };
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
        ((m.params || g.count > 1)
          ? '<p class="model-card__meta">' + (m.params ? esc(m.params) : "") +
            (m.params && g.count > 1 ? " · " : "") +
            (g.count > 1 ? '<span class="mini-plural">' + t("aliases", { n: g.count }) + "</span>" : "") + "</p>"
          : "") +
        "</div>" +
        "</header>" +
        '<div class="model-card__who">' +
        '<p class="model-card__org">' + esc(L(m, "org") || t("noOrg")) + "</p>" +
        accessTag(access) +
        "</div>" +
        '<div class="model-card__benches">' + chips + "</div>" +
        '<footer class="model-card__links">' +
        (linkHtml || '<span class="model-card__none">' + t("noPublic") + "</span>") +
        "</footer></article>"
      );
    })
    .join("");
}

/* ---------------------------------------------------------------- sources -- */
function renderSources() {
  const host = document.getElementById("source-rows");
  if (!host) return;
  const ordered = state.displayOrder.map(function (id) {
    return state.manifest.benchmarks.filter(function (b) { return b.id === id; })[0];
  }).filter(Boolean);

  const KIND = {
    html: { label: t("k_html"), glyph: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>' },
    json: { label: t("k_json"), glyph: '<path d="M8 4H7a3 3 0 0 0-3 3v3l-1 2 1 2v3a3 3 0 0 0 3 3h1M16 4h1a3 3 0 0 1 3 3v3l1 2-1 2v3a3 3 0 0 1-3 3h-1"/>' },
    js: { label: t("k_js"), glyph: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>' },
    paper: { label: t("k_paper"), glyph: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>' },
  };
  const kindOf = function (bench) {
    const a = (bench.upstream && bench.upstream.adapter) || "";
    if (bench.upstream && bench.upstream.static) return "paper";
    if (a === "timelens") return "js";
    if (["mmau", "omnibench", "mmau-pro", "omnivideobench"].indexOf(a) >= 0) return "json";
    return "html";
  };

  host.innerHTML = ordered
    .map(function (b) {
      const bench = state.benches[b.id];
      const kind = KIND[kindOf(bench)];
      const src = (bench.sources || []).filter(function (s) { return s.type === "leaderboard" || s.type === "homepage"; })[0] || (bench.sources || [])[0];
      const fresh = bench.freshness;
      const live = !fresh && !(bench.upstream && bench.upstream.static);

      return (
        '<article class="source-card"' + benchStyle(b.id) + '>' +
          '<header class="source-card__head">' +
            '<span class="bench-card__dot"></span>' +
            '<h4 class="source-card__name">' + esc(bench.name) + "</h4>" +
            '<span class="source-card__zh">' + esc(L(bench, "category")) + "</span>" +
          "</header>" +

          '<div class="source-card__body">' +
            '<span class="source-card__icon"><svg viewBox="0 0 24 24" aria-hidden="true">' + kind.glyph + "</svg></span>" +
            '<div class="source-card__meta">' +
              '<p class="source-card__kind">' + esc(kind.label) + "</p>" +
              '<p class="source-card__adapter">' + esc((bench.upstream && bench.upstream.adapter) || "—") + "</p>" +
            "</div>" +
            '<span class="source-card__status' + (live ? " is-live" : " is-static") + '">' +
              (live ? t("autoSync") : t("staticSnap")) + "</span>" +
          "</div>" +

          '<dl class="source-card__dl">' +
            "<div><dt>" + t("srcDomain") + "</dt><dd>" + esc(bench.domain || "—") + "</dd></div>" +
            "<div><dt>" + t("srcDate") + "</dt><dd>" + esc(bench.asOf || "—") + "</dd></div>" +
            "<div><dt>" + t("srcRows") + "</dt><dd>" + t("rowsN", { n: fmtInt((bench.views || []).reduce(function (n, v) { return n + v.rows.length; }, 0)) }) + "</dd></div>" +
          "</dl>" +

          (src ? '<a class="source-card__link" href="' + esc(src.url) + '" target="_blank" rel="noreferrer noopener">' +
            esc(src.url.replace(/^https?:\/\//, "").slice(0, 40)) + '<span aria-hidden="true">↗</span></a>' : "") +
        "</article>"
      );
    })
    .join("");

  const summary = document.getElementById("sources-summary");
  if (summary) {
    const auto = ordered.filter(function (b) {
      const bench = state.benches[b.id];
      return !(bench.upstream && bench.upstream.static) && !bench.freshness;
    }).length;
    summary.textContent = t("srcSummary", { n: ordered.length, a: auto, s: ordered.length - auto });
  }
  collectReveals(host);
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
    const card = e.target.closest(".bench-card");
    if (card && !e.target.closest("a")) {
      e.preventDefault();
      const id = card.getAttribute("data-bench-id") || (card.querySelector("[data-bench]") || {}).getAttribute?.("data-bench");
      if (id) {
        const b = state.benches[id];
        if (b) { state.view = b.views[0].id; setActive(id); document.getElementById("leaderboards").scrollIntoView({ behavior: "smooth" }); }
      }
      return;
    }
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
    state.modelPage = 1;
    renderModels();
  });
  document.getElementById("model-pager").addEventListener("click", function (e) {
    const b = e.target.closest("[data-page]");
    if (!b || b.disabled) return;
    const n = Number(b.getAttribute("data-page"));
    if (!isFinite(n)) return;
    state.modelPage = n;
    renderModels();
    document.getElementById("models").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("model-filters").addEventListener("click", function (e) {
    const chip = e.target.closest("[data-model-access]");
    if (!chip) return;
    state.modelAccess = chip.getAttribute("data-model-access");
    state.modelPage = 1;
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

/* ------------------------------------------------------------ live update -- */
/* The data is re-synced upstream on a schedule (see .github/workflows/sync.yml).
   The open page polls the tiny manifest; when generatedAt moves it reloads the
   boards — silently if the tab is in the background, via a toast otherwise. */
const POLL_MS = 5 * 60 * 1000;
let pendingUpdate = false;

function renderAll() {
  if (!state.benches[state.active]) state.active = state.order.filter(function (id) { return state.benches[id]; })[0];
  const views = state.benches[state.active].views;
  if (!views.some(function (v) { return v.id === state.view; })) state.view = views[0].id;
  renderNav();
  renderHero();
  renderTabs();
  renderOverview();
  renderAblation();
  renderPanel();
  renderModels();
  renderSources();
  collectReveals(document);
}

function renderLivePill(checking) {
  const pill = document.getElementById("live-pill");
  const text = document.getElementById("live-pill-text");
  if (!pill || !text || !state.manifest) return;
  pill.classList.toggle("is-checking", !!checking);
  text.textContent = checking
    ? t("checking")
    : t("livePill", { t: timeAgo(state.manifest.generatedAt) });
}

function showToast(message, actionLabel, onAction) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.innerHTML = "<span>" + esc(message) + "</span>" + (actionLabel ? '<button type="button">' + esc(actionLabel) + "</button>" : "");
  el.hidden = false;
  const btn = el.querySelector("button");
  if (btn) btn.addEventListener("click", function () { el.hidden = true; onAction(); });
  clearTimeout(showToast.timer);
  if (!actionLabel) showToast.timer = setTimeout(function () { el.hidden = true; }, 4200);
}

async function applyUpdate() {
  const before = state.manifest.generatedAt;
  await loadData(Date.now());
  pendingUpdate = false;
  renderAll();
  if (state.manifest.generatedAt !== before) showToast(t("updatedTo", { t: stamp(state.manifest.generatedAt) }));
}

async function checkForUpdate() {
  if (!state.manifest || pendingUpdate) return;
  renderLivePill(true);
  try {
    const res = await fetch("data/manifest.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return;
    const next = await res.json();
    if (next.generatedAt && next.generatedAt !== state.manifest.generatedAt) {
      pendingUpdate = true;
      if (document.hidden) await applyUpdate();
      else showToast(t("newData"), t("refreshNow"), function () { applyUpdate().catch(function () {}); });
    }
  } catch (err) {
    /* offline or mid-deploy: try again on the next tick */
  } finally {
    renderLivePill(false);
  }
}

function startLiveUpdates() {
  renderLivePill(false);
  setInterval(checkForUpdate, POLL_MS);
  /* relative times ("3 小时前") drift; refresh them every minute */
  setInterval(function () { renderNav(); renderLivePill(false); }, 60 * 1000);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    if (pendingUpdate) applyUpdate().catch(function () {});
    else checkForUpdate();
  });
}

/* nav: hairline once the page scrolls, and mark the section in view */
function initNavState() {
  const nav = document.querySelector(".nav");
  const onScroll = function () { if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (typeof IntersectionObserver !== "function") return;
  const links = Array.prototype.slice.call(document.querySelectorAll(".nav__links a"));
  const io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      links.forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id); });
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  ["overview", "leaderboards", "models", "method"].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });
}

function renderModelFilters() {
  document.getElementById("model-filters").innerHTML = [["all", t("all")], ["open", t("open")], ["closed", t("closed")]]
    .map(function (p) {
      return '<button class="chip" type="button" data-model-access="' + p[0] + '" aria-pressed="' + (p[0] === state.modelAccess) + '">' + p[1] + "</button>";
    })
    .join("");
}

/* ------------------------------------------------------------------- boot -- */
async function init() {
  applyStatic();
  const langBtn = document.getElementById("lang-toggle");
  if (langBtn) langBtn.addEventListener("click", function () { setLang(isZh() ? "en" : "zh"); });
  renderModelFilters();

  try {
    await loadData();
  } catch (err) {
    document.getElementById("bench-panel").innerHTML =
      '<p class="empty">' + t("loadFail", { e: esc(err.message) }) + "</p>";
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
  initNavState();
  startLiveUpdates();
}

init();
