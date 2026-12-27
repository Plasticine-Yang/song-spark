# 01: 初始化工程骨架、学习包契约校验与曲库首页到单曲壳层通路

**Spec:** [spec.md](../../song-spark-mvp/spec.md) · 术语见 [GLOSSARY.md](../../../GLOSSARY.md)

**What to build:** 学习者打开静态 Web 应用后，能看到支持多曲目扩展的精选曲库首页卡片列表（展示歌名、歌手、语速与入门难度标签、预计学完时长与占位进度），点击任意曲目进入该歌曲的学习工作台壳层并可返回曲库；应用启动或加载数据时自动按 `SongIndexV1` / `SongPackV1`（`schemaVersion: 1`）契约校验数据完整性，并提供 1 首轻量测试夹具歌曲保证所有下游工单可独立端到端运行。

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] 使用 `Vite` + `React` + `TypeScript` + `Tailwind CSS` + `Zustand` + `Vitest` + `pnpm` 初始化可构建工程，配置适配 GitHub Pages 子路径部署的相对 `base` 路径
- [ ] 定义并导出领域模型 `SongIndexV1` 与 `SongPackV1`（`schemaVersion: 1`，含语言无关核心层、日语词元扩展层、可选词级时间轴预留字段及 `media` 校验元数据）与严格运行时校验器
- [ ] 提供 1 首完整符合 `SongPackV1` 的轻量测试夹具歌曲与曲库索引，支持精选曲库首页渲染与进入单曲工作台壳层/返回首页
- [ ] 单元测试覆盖 `SongIndexV1` / `SongPackV1` 合法数据通过及缺字段、非法时间轴、错误 `schemaVersion` 报错拦截，且 `pnpm test` 与 `pnpm build` 全绿
