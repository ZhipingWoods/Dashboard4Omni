# 贡献指南

## 最快的三种贡献

| 你想做 | 改哪里 | 别改哪里 |
|---|---|---|
| 某个分数/名次错了 | `scripts/adapters/<id>.mjs` | ❌ 别直接改 `data/benchmarks/*.json` |
| 某模型的 HuggingFace 链接指错了 | `scripts/model-overrides.mjs` | ❌ 别改 `data/models.json` |
| 页面样式/交互 | `assets/css/*`、`assets/js/app.js` | ❌ 别引入框架或图表库 |

## 硬约束

1. **零前端依赖、零构建步骤**：站点由 GitHub Pages 直接托管静态文件。
2. **图表手写 SVG**，统一放在 `assets/js/charts.js`。
3. **样式只用 `assets/css/tokens.css` 的 token**，不写裸 hex / 魔法 px。
4. **动效必须尊重 `prefers-reduced-motion`**，且只解释变化。
5. **数据只由脚本生成**，产物入库。

## 报告数据问题

请附上：

1. 榜单名 + 该行模型名（页面上可直接复制）；
2. 上游链接（点来源卡片的链接）；
3. 上游截图 / 官方数字。

我们改适配器再重跑同步，不会手改 JSON——否则下次同步就被覆盖了。

## 新增榜单

完整步骤见 [`docs/ADAPTERS.md`](docs/ADAPTERS.md)。最短路径：

```bash
cp scripts/adapters/mmau.mjs scripts/adapters/my-bench.mjs   # 从最像的一份开始改
# 改 meta 与 run()，然后在 scripts/sync.mjs 的 ADAPTERS 里注册
npm run sync && npm run serve
```

前端不需要改动：tab、总览卡、来源卡都由 `manifest.json` 驱动。

## 修正模型链接

```bash
# 1. 在 scripts/model-overrides.mjs 里加一条 pin
#    "slug": { hf: "Org/Repo", github: "https://github.com/Org/Repo" }
npm run models:enrich   # 2. 重算（pin 会覆盖自动检索结果）
npm run links:verify    # 3. 确认新链接可达
```

**为什么必须人工 pin**：自动检索按名字搜官方仓库，会命中同名项目——`TRACE`（视频时序定位）会被匹配到 `PII-Tracer`，`Ola`（全模态模型）会撞上 Ollama。文件头有完整的踩坑清单。

## 改 UI

- 先读 [`DESIGN.md`](DESIGN.md)：衬线只做标题且恒 400 字重、投影只给浮动卡片、颜色分 strong/tint/dark 三层、条形一律从 0 起。
- 数据可视化用 `charts.js` 里现有函数；要加新图也放那里，保持「返回 HTML 字符串」的约定。
- 改完自检：

```bash
node --check assets/js/app.js
npm run links:verify
node scripts/shot.mjs "http://localhost:4173/" out/after.png 1440 900 0 <scrollY> 1
node scripts/shot.mjs "http://localhost:4173/" out/m.png 390 844 0 0 2   # 手机不得横向滚动
```

## 提交信息

沿用 Conventional Commits 前缀，正文用陈述句说明**为什么**：

```
fix(adapter): MMAU 的 Test-mini 列被误读成 Test

上游在 2025-12 之后把表头改成两行,旧的列索引把 Test-mini 覆盖到了 Test 上。
改为按表头文本匹配,并在列数不符时抛错而不是静默截断。
```

常用前缀：`feat` / `fix` / `docs` / `refactor` / `chore`。数据快照的自动提交由 CI 用 `chore(data): …`。

## Pull Request 检查单

- [ ] `node --check` 过所有改动的 js/mjs
- [ ] `npm run sync` 四类榜单全部 `ok`，行数与上游一致
- [ ] `npm run links:verify` 全绿
- [ ] 1440px 与 390px 各截一张图，确认无布局塌陷 / 横向滚动
- [ ] 若改了数据产物，说明是哪个上游、什么时间点的变化
- [ ] 若新增了图表，确认它**编码的是真实数据**、缺值不画柱、且不靠颜色单独传达信息

