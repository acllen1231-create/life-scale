# 人生刻度 · LIFE SCALE

全人群通用的游戏化个人自测与《个人使用说明书》Web 应用（纯前端零后端、本地 `localStorage` 存储、13 个微关卡 + 10 枚成就徽章 + 360° 好友盲测）。

- **线上正式地址**：https://life.ranbox.top
- **好友 360° 帮测页**：https://life.ranbox.top/mirror.html

## 目录结构（多 AI 协作统一改这里）
- `src/data/stage1.js` — 第 1 章：12 题做事习惯快测 + Go/No-Go 反应刹车试次生成
- `src/data/stage2.js` — 第 2/3 章：40 题性格底色 + 24 题职业天赋 + 18 题价值两难与风险博弈
- `src/data/stage3.js` — 第 4 章：Stroop 抗干扰 + 顺倒序数字记忆 + CRT-7 + 28 题 360° 盲测编解码（`LS28:`）
- `src/data/theater.js` — 第 10 关：8 幕现实情境微剧场（高情商与处事段位）
- `src/engine/diagnosis.js` — 全人群计分、6 大原型动态匹配、避坑与实操外挂、10 枚成就徽章与 AI 规划包生成
- `src/ui/styles.css` — 视觉样式（冷银白 `#E4E8EE` / `#FFFFFF` + 炭黑 `#11161C` + 信号蓝 `#0047DF`）
- `src/ui/app.js` — 引导首屏、3 标签导航（闯关 / 我的报告 / 好友帮测）与全关卡交互逻辑
- `tests/engine.test.mjs` — Node 原生单元测试
- `build.mjs` — 打包输出离线单文件 `dist/` 与线上部署包 `web-dist/`（`index.html` + `mirror.html`）
- `netlify.toml` — Netlify 自动构建配置（每次推送到 `main` 自动执行 `npm test && npm run build` 并发布 `web-dist/`）

## 本地开发与校验（给 Antigravity / ChatGPT Codex / WorkBuddy）
```bash
npm test       # 必须全过
npm run build  # 生成 dist/（离线版）与 web-dist/（线上版）
```

> 约定：所有功能或文案修改均在 `src/` 下完成，通过 `npm test` 后提交合并到 `main` 分支，Netlify 会在 15～30 秒内自动同步上线到 `https://life.ranbox.top`。
