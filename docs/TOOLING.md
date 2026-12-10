# 工具手册

仓库里有 5 个开发侧脚本，都不参与生产构建。

| 脚本 | 命令 | 作用 |
|---|---|---|
| `scripts/serve.mjs` | `npm run serve` | 本地静态服务器（生产同款静态托管） |
| `scripts/shot.mjs` | `node scripts/shot.mjs …` | 用 CDP 驱动无头 Chrome 截图，做视觉回归 |
| `scripts/probe.mjs` | `node scripts/probe.mjs …` | 在真实渲染后的页面里求值，调试渲染/样式 |
| `scripts/verify-links.mjs` | `npm run links:verify` | 校验全部出站链接 |
| `scripts/sync.mjs` / `enrich-models.mjs` | `npm run sync` / `models:enrich` | 数据管道，见 [DATA.md](./DATA.md) |

## 1. 本地服务器

```bash
npm run serve            # → http://localhost:4173
PORT=8080 npm run serve  # 换端口
```

**必须用服务器打开**：站点用 `fetch()` 读 `data/*.json`，`file://` 协议会被 CORS 拦掉，页面会是空白。

服务器只做两件事：按扩展名给 Content-Type、`cache-control: no-store`（改完刷新即生效）。
它还会拒绝任何解析后跳出项目根目录的路径。

## 2. 截图（`scripts/shot.mjs`）

不依赖 Playwright：自己起一个无头 Chrome，通过 DevTools 协议等页面 `fetch` 完成后再截图。

```bash
node scripts/shot.mjs [url] [out] [宽] [高] [整页] [scrollY] [像素比] [@预置脚本]
```

| 位置 | 默认 | 说明 |
|---|---|---|
| 1 `url` | `http://localhost:4173/` | 目标地址 |
| 2 `out` | `screenshots/home.png` | 输出 PNG；目录不存在会自动建 |
| 3 `宽` | `1440` | 视口宽（CSS px） |
| 4 `高` | `1000` | 视口高（CSS px） |
| 5 `整页` | `1` | `1` 截整页（最高 12000px），`0` 只截视口 |
| 6 `scrollY` | `0` | 截图前滚到该位置 |
| 7 `像素比` | `2` | devicePixelRatio；`1` 输出更小、`2` 更清晰 |
| 8 `@预置脚本` | — | 截图前在该页执行的 JS 文件，`@` 开头 |

常用组合：

```bash
# 首屏（视口截图，不是整页）
node scripts/shot.mjs "http://localhost:4173/" out/hero.png 1440 900 0 0 1

# 滚到 2380px 再截，检查榜单面板
node scripts/shot.mjs "http://localhost:4173/" out/panel.png 1440 900 0 2380 1

# 手机宽度
node scripts/shot.mjs "http://localhost:4173/" out/mobile.png 390 844 0 0 2

# 先点开某个 tab / 展开某一行，再截图
echo "document.querySelector('[data-bench-tab=worldsense]').click()" > /tmp/pre.js
node scripts/shot.mjs "http://localhost:4173/" out/ws.png 1440 900 0 2380 1 @/tmp/pre.js
```

> 截图工具会写 `screenshots/`，该目录已在 `.gitignore` 里；`docs/preview-*.png` 才是入库的预览图。

## 3. 页面探针（`scripts/probe.mjs`）

在渲染完成的真实页面里执行表达式并打印结果——**调试渲染最省力的工具**，比反复截图猜快得多。

```bash
node scripts/probe.mjs [url] [表达式或@文件] [scrollY]
```

```bash
# 数一下渲染结果
node scripts/probe.mjs http://localhost:4173/ \
  "JSON.stringify({cards:document.querySelectorAll('.bench-card').length})"

# 取计算样式（验证 token 是否生效）
node scripts/probe.mjs http://localhost:4173/ \
  "getComputedStyle(document.querySelector('.bench-card')).backgroundColor"

# 复杂表达式写进文件，避免命令行转义
echo '(function(){ /* … */ return JSON.stringify(out) })()' > /tmp/p.js
node scripts/probe.mjs http://localhost:4173/ @/tmp/p.js
```

它还会捕获并打印页面里的 `console.error` 与未捕获异常——页面「什么都没渲染」时先跑它。

## 4. 链接校验（`npm run links:verify`）

```bash
npm run links:verify          # 报告，有失效则退出码 1
npm run links:verify -- --fix  # 顺手把失效的模型链接从 models.json 里摘掉
```

三种检查方式（环境所限，各有替代）：

| 类型 | 检查方式 |
|---|---|
| `hf` | 走 `hf-mirror.com` 的 API 索引（直连 huggingface.co 在部分网络不可达） |
| `modelscope` | 官方 `api/v1/models/<repo>`，200 才算存在 |
| `github` | `raw.githubusercontent.com/<repo>/<branch>/README.md` 探测默认分支 |
| 其它 | 直接请求，2xx/3xx 算通 |

它会先按 URL 去重（298 条引用 → 约 200 个唯一 URL），失败时带退避重试，避免把限流误判成 404。

## 5. 数据管道速查

```bash
npm run sync                # 抓 8 个榜单并重写 data/benchmarks/* + manifest
npm run sync -- --fresh     # 忽略磁盘缓存
npm run sync -- --check     # 只比对上游快照是否变化，不改文件（CI 用）
npm run models:enrich       # 重算模型注册表（--offline 只用缓存）
```

HTTP 缓存落在 `.cache/`（已 gitignore）。适配器抓到的原始响应也在这里，调试解析时可以翻。

## 6. 一条推荐的视觉修改流程

```bash
npm run serve &                        # 1. 起服务
node scripts/probe.mjs http://localhost:4173/ @/tmp/p.js   # 2. 先确认数据/结构对不对
node scripts/shot.mjs http://localhost:4173/ out/a.png 1440 900 0 <scrollY> 1   # 3. 截图看
# 4. 改代码，重复 2–3
node scripts/shot.mjs "http://localhost:4173/" out/m.png 390 844 0 0 2          # 5. 手机也看一眼
```

改样式后务必检查：390px 无横向滚动、明暗无关（本站只有亮色）、`prefers-reduced-motion` 下动效关闭。
