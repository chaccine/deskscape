# DeskScape · 多风格治愈书桌壁纸库

一个网址里收藏多张可互动的治愈书桌「动态壁纸」，像换壁纸一样随时切换风格。纯前端、零后端依赖，可直接部署到 GitHub Pages。

在线地址：https://chaccine.github.io/deskscape/

## 当前收录的书桌

| id | 名称 | 风格 | 说明 |
| --- | --- | --- | --- |
| `nordic`（默认） | 北欧森系 | 3D 治愈 | 高精圆角 PBR 3D 窗景桌 |
| `kyoto` | 京町雨夜 | 手绘插画 | 2.5D 手绘插画书桌 · 打盹橘猫 |
| `rain-window` | 雨窗诗篇 | 极简擦窗 | GLSL 雨滴折射 · 擦雾解压台 |

## 目录结构

```
apps/
  nordic/        B 版源码（Vite + Three.js，需要构建）
  kyoto/         A 版源码（原生 ES Module 静态页面）
  rain-window/   C 版源码（原生 ES Module 静态页面）
shell/
  index.html     外层切换壳子（零依赖，全屏 iframe + 切换胶囊）
  desks.json     风格清单，驱动切换面板
scripts/
  build-all.mjs  一键组装 dist/
dist/            构建产物（部署到 gh-pages 的内容，不提交到 main）
```

## 切换壳子

- 全屏无边框 iframe，切换时用柔和暗色遮罩交叉淡入淡出（约 260ms），避免白屏闪烁；同一时间只加载当前这一张书桌。
- 打开时优先读取 `?desk=<id>`，其次读取 `localStorage` 的 `deskscape:active-desk`，都没有则打开默认的 `nordic`；切换后自动用 `history.replaceState` 同步 `?desk=`，方便分享单张书桌。
- 桌面端：顶部居中偏下（`top: 64px`）的半透明磨砂胶囊「换张书桌 · 北欧森系 ▾」，下移是为了避开「雨窗诗篇」顶部居中的提示语。
- 手机端：右侧 `top: 132px; right: 12px` 的紧凑胶囊「换书桌 ▾」，避开左上标题、右上时钟 / 按钮和左上玻璃风铃。
- 点击胶囊展开毛玻璃卡片列表；点击外部或按 `Esc` 收起。面板底部「隐藏切换键」可进入纯享壁纸模式，按 `M` 恢复。

## 新增一种风格

1. 把新风格源码放到 `apps/<new-id>/`（静态页面直接放 `index.html`；Vite 项目放 `package.json` 且 `scripts.build` 为构建命令）。
2. 在 `shell/desks.json` 追加一条：
   ```json
   { "id": "<new-id>", "name": "名称", "subtitle": "副标题", "tag": "标签", "color": "#aabbcc", "path": "./desks/<new-id>/index.html" }
   ```
3. `npm run build`，新风格会自动出现在切换面板中。

## 开发与构建

```bash
npm install
npm run build    # 运行各子项目单测，构建 / 复制到 dist/desks/<id>/，并复制 shell 与 .nojekyll
npm run preview  # 构建后在 http://localhost:4173 预览 dist/
```

部署：把 `dist/` 的内容发布到 `gh-pages` 分支即可。所有资源均为相对路径，适配 `/deskscape/` 子路径。
