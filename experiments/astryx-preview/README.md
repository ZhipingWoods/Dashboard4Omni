# Astryx 试做（未接入站点）

这里保留了早期评估 [Meta Astryx](https://github.com/meta/astryx)（React 19 + StyleX 组件库）时的产物：

- `src/pages/table-page.tsx` — `astryx template table-page` 生成的榜单模板
- `src/pages/preview.tsx` — 套上 `Theme` 的包装页
- `astryx-themes.js` — `astryx theme add neutral` 生成的主题模块
- `GEMINI.md` — Astryx CLI 写入的 agent 文档

## 为什么没有采用

站点要保持「零依赖、零构建、一个 HTML 文件就能跑」。Astryx 需要 React 19 + bundler，
单页导出约 **2.0 MB**，而当前整站是 **84 KB**。评估结论：不迁移。

`package.json` 里的 `@astryxdesign/*` 依赖只为能继续运行 `npx astryx` CLI 而保留，
主站不 import 这里的任何文件。
