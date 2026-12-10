# OmniBoard · Omni-modal Model Leaderboards

**English** · [中文](README_zh.md)

**Eight omni-modal leaderboards on one screen.** Compare rankings in one place, read the per-task metrics, compare model skill profiles, and jump straight to each model's weights, code and data.

A purely static site: no frontend dependencies, no build step. Scripts sync the data from the official upstreams. GitHub Actions fetches **every 6 hours**, commits any diff and redeploys GitHub Pages. An open page checks `data/manifest.json` every 5 minutes and offers a one-click refresh when new data lands (background tabs update silently).

![Hero](docs/preview-desktop.png)
![Overview](docs/preview-overview.png)

---

## Leaderboards

| # | Board | Focus | Primary metric | Source | Sync method |
|---|---|---|---|---|---|
| 01 | **Daily-Omni** | Omni-modal understanding (audio-visual temporal alignment) | Avg accuracy (%) | [Project page](https://lliar-liar.github.io/Daily-Omni/) | HTML tables (6) |
| 02 | **TimeLens-Bench** | Video temporal grounding (VTG) | Mean of 12 metrics | [Project page](https://timelens-arc-lab.github.io/) | Inline page constant |
| 03 | **MMAU** | Audio understanding and reasoning | Avg / Test (%) | [Project page](https://mmaubench.github.io/) | Official JSON |
| 04 | **EmbSpatial-Bench** | Embodied spatial understanding | Accuracy (%) | [Paper, Table 2](https://arxiv.org/abs/2406.05756) | Paper table |
| 05 | **WorldSense** | Real-world audio-visual understanding | Mean over 8 domains (%) | [Project page](https://jaaackhongggg.github.io/WorldSense/) | HTML table |
| 06 | **OmniBench** | Image + audio + text understanding | Overall (%) | [Project page](https://m-a-p.ai/OmniBench/) | Official JSON (4 input conditions) |
| 07 | **MMAU-Pro** | General audio intelligence | Average (%) | [Project page](https://sonalkum.github.io/mmau-pro/) | Official JSON |
| 08 | **OmniVideoBench** | Long-video audio-visual understanding | Overall (%) | [Project page](https://omnivideobench.github.io/omnivideobench_home/) | Official JSON (length buckets) |

> Current snapshot: **8 boards · 236 score entries · 170 model records (151 cards after merging aliases) · 298 verified links** (about 200 unique URLs).
> Every score, entry and definition comes from each benchmark's official release. This project produces no evaluation numbers of its own; it only carries them over, normalises them and displays them.

## Page layout

| Section | Contents |
|---|---|
| Hero | Serif headline, live-sync pill, three floating cards (Top 3, totals, leader score per board) |
| **01 Overview** | 8 floating cards: radial ring (leader score), rank→score curve, lead over #2, **top-3 list**, modality icons |
| — | Dumbbell chart: how the same models score under visual + audio / visual only / audio only |
| **02 Leaderboards** | **Horizontal gradient bar chart** by default; a side rail with rank curve, score histogram and open/closed donut |
| — | Switch to **Table** for every metric; sortable headers, expandable rows (each with a **radar chart** and model links) |
| **03 Models** | Insight tiles (models / multi-board / organisations) and a **14×8 coverage dot matrix** (hover to highlight, click to filter) |
| — | Index rows: model · **organisation** · board badges · links; **20 per page, 8 pages** |
| **04 Method** | Three explainer cards, a peach scope card, and **8 upstream source cards** (collection type / auto or static / three facts / upstream link) |

## Features

- **Bilingual**: English by default, Chinese one click away in the nav (the choice is remembered; `?lang=zh` / `?lang=en` link straight to a language). Chinese lives in `*_zh` fields and in the `STR` table in `app.js`.
- **Charts first**: bars, donut, radar, dumbbell, histogram, dot matrix, radial ring and axis-free curve, 8 chart types in hand-written SVG with no chart library.
- **Multiple views per board**: Daily-Omni's 6 modality-ablation tables and OmniBench's 4 input conditions are switchable.
- **Restrained motion**: counting numbers, bars growing from zero, section reveals, cross-fades between boards; all gated by `prefers-reduced-motion`.
- **Accessibility**: headers are `<button>` with `aria-sort`, row expanders are `<button>`, 2px focus rings; body text contrast ≥4.5:1 (`--ink-2` measures 5.69–6.11:1 on all 8 tints).
- **Reproducible data**: `npm run sync -- --check` detects upstream drift in CI; every outbound link is checked.
- **Stays fresh**: 6-hourly sync with automatic redeploy, plus in-page polling for new data.

## Quick start

```bash
npm run serve            # → http://localhost:4173
npm run sync             # re-fetch every board from upstream (--fresh bypasses the HTTP cache)
npm run sync -- --check  # only check whether upstream changed (exit 1 = drift)
npm run models:enrich    # refresh the model link registry (HF / ModelScope / arXiv)
npm run links:verify     # check every outbound link (--fix drops dead ones)
```

> Double-clicking `index.html` won't work: browsers block `fetch()` under `file://`. Use `npm run serve` or any static server.

## Data flow

```
Official upstreams (HTML / inline JS / JSON / paper tables)
        │  scripts/adapters/*.mjs      one adapter per board → shared schema
        ▼
data/benchmarks/*.json                  sorted, ranked, annotated (committed)
        │  scripts/enrich-models.mjs     name → official repo lookup + existence check
        ▼
data/models.json                         model registry: org, params, links
        │  assets/js/app.js + charts.js  rendered in the browser (no framework)
        ▼
index.html                              static site → GitHub Pages
```

### Board JSON schema

```jsonc
{
  "id": "daily-omni",
  "name": "Daily-Omni",
  "primaryMetric": { "key": "avg", "label": "Avg accuracy", "unit": "%" },
  "sources": [{ "type": "leaderboard", "label": "Official leaderboard", "label_zh": "官方榜单", "url": "..." }],
  "freshness": { "level": "lagging", "note": "...", "note_zh": "..." },  // optional: flags a lagging board
  "views": [{                                                          // a board can have several tables
    "id": "omni-av", "label": "Omni · visual + audio", "label_zh": "全模态 · 视觉 + 音频", "digits": 2, "primary": "avg",
    "columns": [{ "key": "avg", "label": "Avg", "short": "Avg", "group": "Overall", "group_zh": "总分", "primary": true }],
    "rows": [{ "id": "abot-omni-preview", "name": "…", "access": "closed",
               "values": { "avg": 88.39 }, "rank": 1, "baseline": false }]
  }]
}
```

English is the base field; Chinese sits beside it with a `_zh` suffix. See [docs/DATA.md](docs/DATA.md) for every field.

## Directory layout

```
.
├── index.html                 site shell
├── assets/
│   ├── css/tokens.css         design tokens (colour / type scale / spacing / radii / shadows)
│   ├── css/app.css            all component styles
│   ├── js/charts.js           hand-written SVG charts (bars/donut/radar/dumbbell/histogram/matrix/ring/curve)
│   └── js/app.js              data loading + rendering + interaction + i18n
├── data/
│   ├── benchmarks/*.json      normalised snapshots of the 8 boards
│   ├── manifest.json          index (the hero and overview read it directly)
│   └── models.json            model registry (170 records, with orgs and links)
├── scripts/
│   ├── sync.mjs               sync entry point (--fresh / --check)
│   ├── adapters/*.mjs         8 board adapters
│   ├── lib/                   http (retries + disk cache) / html / normalize
│   ├── enrich-models.mjs      model link lookup and verification
│   ├── model-overrides.mjs    hand-pinned model links (override automatic results)
│   ├── verify-links.mjs       full outbound link check
│   ├── serve.mjs              local static server
│   └── shot.mjs / probe.mjs   visual QA tools (screenshots / in-page evaluation, dev only)
├── experiments/astryx-preview/  an Astryx trial, **not wired into the site** (see its README)
├── .github/workflows/         pages.yml (deploy) + sync.yml (every 6 h; triggers a deploy)
├── docs/
│   ├── DATA.md                data dictionary (board JSON and model registry, field by field)
│   ├── ADAPTERS.md            adapter guide (full steps for adding a board)
│   ├── TOOLING.md             tooling (screenshots / probe / link checks / visual QA)
│   └── preview-*.png          section previews
├── DESIGN.md                  design decisions
├── CONTRIBUTING.md            contribution guide
├── CHANGELOG.md               changelog
├── AGENTS.md                  constraints for AI coding agents
├── README.md                  this file (English, default)
└── README_zh.md               Chinese README
```

The documents under `docs/`, plus DESIGN, CONTRIBUTING, CHANGELOG and AGENTS, are written in Chinese.

## Documentation

| Document | Read it for |
|---|---|
| [README.md](README.md) / [README_zh.md](README_zh.md) | What the project is, how to run and deploy it (English / Chinese) |
| [DESIGN.md](DESIGN.md) | Visual system, component rules, design decisions and trade-offs |
| [docs/DATA.md](docs/DATA.md) | Both data artifacts field by field, sorting and ranking rules |
| [docs/ADAPTERS.md](docs/ADAPTERS.md) | How to add a board (full example and common pitfalls) |
| [docs/TOOLING.md](docs/TOOLING.md) | Screenshots, probe, link checks, recommended visual workflow |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Three quickest ways to contribute, commit style, PR checklist |
| [CHANGELOG.md](CHANGELOG.md) | What changed in each version, and why things were removed |
| [AGENTS.md](AGENTS.md) | Hard constraints and self-check list for AI coding agents |

## Deploying to GitHub Pages

1. Push the repository (default branch `main`).
2. Under **Settings → Pages → Source**, choose **GitHub Actions**.
3. `pages.yml` publishes automatically. After that, every scheduled `sync.yml` run triggers a redeploy through `workflow_run`.

The site uses relative paths throughout, so it works as a project page or a user page; the nav's **Source** button detects the GitHub Pages domain automatically.

## Scope and disclaimer

- **No cross-board composite score**: benchmarks differ too much in task and difficulty for a weighted average to mean anything. Only within-board rankings and appearance counts are shown.
- **Precision matches the official release**: no padding, no rounding.
- **Baseline rows are kept** (random guess, human ceiling) at the bottom of each table, and never affect axes or bar scaling.
- **Lagging boards are flagged**: MMAU and EmbSpatial-Bench update slowly upstream; their cards are marked **Static snapshot** with the reason.
- Scores belong to each benchmark's authors; model names and trademarks belong to their organisations. If an upstream asks for an entry to be taken down, open an issue.

## Contributing

- **Data errors**: include the upstream link and a screenshot. We fix the adapter, never the JSON by hand.
- **New boards**: add a module under `scripts/adapters/` that exports `meta` and `run()`, register it in `ADAPTERS` in `scripts/sync.mjs`; the frontend adapts on its own (order comes from the manifest's `index`). Give text fields an English base value and a `*_zh` Chinese sibling.
- **Fixing model links**: pin the right repository in `scripts/model-overrides.mjs`, then run `npm run models:enrich && npm run links:verify`.

## License

Code: [MIT](LICENSE). Leaderboard data: property of the respective benchmark authors.
