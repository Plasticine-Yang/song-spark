# 03: 实现 GitHub Release 媒体同步脚本、构建强校验与 GitHub Pages CI

**Spec:** [spec.md](../../song-spark-mvp/spec.md)（第 6、8 节）· [ADR-0001](../../../docs/adr/0001-static-same-origin-dual-stem-audio.md) · [ADR-0002](../../../docs/adr/0002-agent-authored-song-pack-and-line-level-sync.md)

**What to build:** 维护者或 GitHub Actions 构建站点时，自动按曲库索引校验所有纯文本**歌曲学习包**，从专用 GitHub Release（`song-media`）拉取每首歌对应的 `<song-id>.tar.gz` 归档包、执行 `sha256` 硬校验并解压进被 `.gitignore` 忽略的同源静态目录，最终一键产出可部署至 GitHub Pages 的静态站点（本地开发无网络/测试夹具时亦可顺畅工作）。

**Blocked by:** 01: 初始化工程骨架、学习包契约校验与曲库首页到单曲壳层通路

**Status:** done

- [x] 实现学习包批量校验脚本：遍历曲库索引与所有 `pack.json`，当存在非法 `schemaVersion`、时间轴倒挂/越界、缺失必要字段或媒体/TTS 引用不完整时返回非零退出码阻断构建
- [x] 实现媒体同步脚本：支持从 GitHub Release 下载 `<song-id>.tar.gz`、校验 `sha256` 并解压 `vocal.m4a`/`inst.m4a`/`tts/*.m4a` 至同源静态目录，且支持本地离线缓存命中跳过重复下载与本地开发测试夹具模式
- [x] 缺失媒体包或 `sha256` 不匹配时构建立即报错中止，绝不静默跳过产出坏曲目
- [x] 编写 `.github/workflows/pages.yml`，串联「同步校验媒体 → 校验学习包 → 运行单元测试 → 构建静态产物 → 部署 GitHub Pages」
- [x] 单元测试覆盖归档 `sha256` 校验成功/篡改失败、解压文件缺失检测与非法学习包阻断逻辑

## Comments

- Merged into `feat/song-spark-mvp` at `3d59dea81523ddfe5fe29ead41b1e4bee90f49a4` (impl commit `a4ec30a`).
- Verified with `node scripts/sync-song-media.mjs --fixture`, `node scripts/validate-song-packs.mjs --check-media`, `pnpm test` (incl. 15 tests in `scripts/__tests__/mediaSyncAndValidation.test.ts`), and `pnpm build`. No `public/media/` or `.cache/` files tracked.
