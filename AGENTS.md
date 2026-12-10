# AGENTS.md

给 AI 编码代理的项目说明。**请先读完再改代码。**

## 这是什么

OmniBoard：一个静态的全模态模型评测看板。8 个榜单、236 条成绩、151 张模型卡片，数据由脚本从官方上游同步。

## 硬约束（不要违反）

1. **零前端依赖、零构建步骤。** 站点是纯 HTML + CSS + 原生 ES module，直接由 GitHub Pages 托管。不要引入 React / Vue / Tailwind / 任何图表库 / 任何 bundler。
2. **图表全部手写 SVG**，统一放在 `assets/js/charts.js`，每个函数返回 HTML 字符串。新增图表也放这里，保持零依赖。
3. **数据只在脚本里改。** `data/benchmarks/*.json` 与 `data/models.json` 由 `scripts/` 生成；要修正数据就改适配器或 `scripts/model-overrides.mjs`，不要手改 JSON。
4. **样式只用 token。** 颜色/间距/圆角/投影一律用 `assets/css/tokens.css` 里的变量，不要在组件里写裸 hex 或魔法 px。
5. **双语：英文是默认字段，中文放 `*_zh`。** 数据里写 `label` + `label_zh`、`notes` + `notes_zh` 等；界面文案写进 `app.js` 的 `STR`（`key` + `key_zh`），用 `t(key)` 取；读数据字段用 `L(obj, "field")`；`index.html` 的静态文案用 `data-i18n` / `data-i18n-attr` 标记。不要在组件里硬编码中文。
6. **动效必须尊重 `prefers-reduced-motion`**，且只解释变化，不做装饰。

## 文件地图

| 路径 | 作用 |
|---|---|
| `index.html` | 页面骨架（首屏 / 01 总览 / 02 榜单 / 03 模型 / 04 方法） |
| `assets/css/tokens.css` | 设计令牌：8 个榜单色族的 strong / tint / dark 三层，字阶，间距，圆角，投影 |
| `assets/css/app.css` | 全部组件样式 |
| `assets/js/charts.js` | 图表库：`barRows` `donut` `ring` `radar` `curve` `histogram` `dotMatrix` `dumbbell` `topThree` |
| `assets/js/app.js` | 数据加载、渲染、排序/筛选/分页/展开、动效 |
| `scripts/adapters/*.mjs` | 每个榜单一个适配器，导出 `meta` 与 `run(ctx)` |
| `scripts/sync.mjs` | 同步入口（`--fresh` / `--check`） |
| `scripts/model-overrides.mjs` | 人工钉住的模型链接（自动检索会误配，见文件头注释） |
| `data/` | 生成产物，需提交入库 |

## 命令

```bash
npm run serve            # 本地预览 :4173（必须用服务器，file:// 会被 fetch 拦截）
npm run sync             # 重抓全部榜单
npm run sync -- --check  # 漂移检测（退出码 1 = 上游变了）
npm run models:enrich    # 刷新模型入口注册表
npm run links:verify     # 校验全部出站链接
```

## 改完必须自检

1. `node --check` 所有改过的 `.js` / `.mjs`。
2. `npm run links:verify` 全绿。
3. 截图对比：`node scripts/shot.mjs "http://localhost:4173/" out.png 1440 900 0 <scrollY>`；`scripts/probe.mjs` 可在页面里取任意表达式的结果（调试渲染很有用）。
4. 移动端 390px 不得出现横向滚动。

## 视觉规则（来自 DESIGN.md）

- 衬线标题**只用于标题且恒为 400 字重**；数字用无衬线 + `tabular-nums`，不要用等宽字体。
- 投影**只给浮动卡片**；内容卡片无边框无投影。
- 颜色分三层：strong 只做填充/点/条，tint 做卡片与徽章底，dark 做浅底上的小字（对比度 5.7:1+）。
- 条形图一律从 0 起；缺值不画柱，绝不画残桩。
- 8 个榜单各有专属色族，四列排布时注意竖向不要放近似色（绿/青、蓝/深蓝）。

## 一个 parked 的实验

`experiments/astryx-preview/` 是早期评估 Meta Astryx（React + StyleX）的试做，**没有接入站点**，`package.json` 里的 `@astryxdesign/*` 依赖只为运行它的 CLI 保留。不要把它当成站点的技术栈，也不要为了它给主站引入构建步骤。
