# 09: 样板曲山下達郎「RECIPE（レシピ）」离线真双轨加工、Release 发布与 GitHub Pages 上线

**Spec:** [spec.md](../../song-spark-mvp/spec.md)（第 6.2、8、9 节）· [ADR-0002](../../../docs/adr/0002-agent-authored-song-pack-and-line-level-sync.md)

**What to build:** 将维护者提供的真实山下達郎「RECIPE（レシピ）」音频按标准零付费离线流水线加工为高质量对齐双轨与口语参考音，上传至 `Plasticine-Yang/song-spark` 的 `song-media` GitHub Release，填入正式 `pack.json` 与 `sha256`，并开启 GitHub Pages 完成首版线上真听真录验收。

**Blocked by:** 03: 实现 GitHub Release 媒体同步脚本、构建强校验与 GitHub Pages CI

**Status:** ready-for-human

- [ ] 在本地 `uv` 隔离环境中对原曲 MP3 运行 `python-audio-separator`（`BS-RoFormer` / `htdemucs`）分离严格对齐的**人声轨**与**伴奏轨**，并用 `ffmpeg` 压制为 AAC-LC `.m4a`（96–128 kbps）
- [ ] 使用 `stable-ts` 对分离人声轨与修正唱音文本执行逐句强制对齐并人工抽检副歌/长音边界，使用 macOS `say -v Kyoko` + `ffmpeg` 生成 12 条可迁移表达口语参考音（`.m4a`）
- [ ] 打包为单个 `recipe-tatsuro-yamashita.tar.gz`（约 6–8 MB），计算 `sha256` 并上传至 `Plasticine-Yang/song-spark` 仓库的 `song-media` Release，同步更新正式 `pack.json` 与 `index.json`
- [ ] 在 GitHub 仓库 Settings → Pages 启用 GitHub Actions 部署源，触发 `pages.yml` 成功上线并在桌面端与手机浏览器实测双轨切换、变速不变调与本地自查录音全链路
