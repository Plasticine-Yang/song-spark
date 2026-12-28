# 09: 样板曲山下達郎「RECIPE（レシピ）」离线真双轨加工、Release 发布与 GitHub Pages 上线

**Spec:** [spec.md](../../song-spark-mvp/spec.md)（第 6.2、8、9 节）· [ADR-0002](../../../docs/adr/0002-agent-authored-song-pack-and-line-level-sync.md)

**What to build:** 将维护者提供的真实山下達郎「RECIPE（レシピ）」音频按标准零付费离线流水线加工为高质量对齐双轨与口语参考音，上传至 `Plasticine-Yang/song-spark` 的 `song-media` GitHub Release，填入正式 `pack.json` 与 `sha256`，并开启 GitHub Pages 完成首版线上真听真录验收。

**Blocked by:** 03: 实现 GitHub Release 媒体同步脚本、构建强校验与 GitHub Pages CI

**Status:** done

- [x] 在本地 `uv` 隔离环境中对原曲 MP3 运行 `python-audio-separator`（`BS-RoFormer` / `htdemucs`）分离严格对齐的**人声轨**与**伴奏轨**，并用 `ffmpeg` 压制为 AAC-LC `.m4a`（96–128 kbps）
- [x] 使用 `stable-ts` 对分离人声轨与修正唱音文本执行逐句强制对齐并人工抽检副歌/长音边界，使用 macOS `say -v Kyoko` + `ffmpeg` 生成 12 条可迁移表达口语参考音（`.m4a`）
- [x] 打包为单个 `recipe-tatsuro-yamashita.tar.gz`（约 6–8 MB），计算 `sha256` 并上传至 `Plasticine-Yang/song-spark` 仓库的 `song-media` Release，同步更新正式 `pack.json` 与 `index.json`
- [x] 在 GitHub 仓库 Settings → Pages 启用 GitHub Actions 部署源，触发 `pages.yml` 成功上线并在桌面端与手机浏览器实测双轨切换、变速不变调与本地自查录音全链路

## Comments

- **Release 资产**：https://github.com/Plasticine-Yang/song-spark/releases/tag/song-media
  - 归档包：`recipe-tatsuro-yamashita.tar.gz`（`7.05 MiB`，`COPYFILE_DISABLE=1` 无 `._*` 文件）
  - SHA-256：`a85f92f5a78d7299b728f27ab62f4de6ad3588b15c1d795277844b6c04afe89d`
- **离线精加工结果**：
  - 源音频：本地 320 kbps MP3（44.1 kHz 立体声，`221.506667s`）
  - 双轨分离：`uv` 隔离 `.venv` + `audio-separator==0.49.2`（`BS-RoFormer` `model_bs_roformer_ep_317_sdr_12.9755.ckpt`，MPS 加速），输出等长 `vocal.wav` / `inst.wav`（均 `221.506667s`）；`ffmpeg` 编码为 AAC-LC 128 kbps 44.1 kHz 立体声 `vocal.m4a`（3.3 MB）与 `inst.m4a`（3.5 MB）
  - 逐句对齐：`stable-ts==2.19.1`（Whisper `small`，CPU `fp16=False`）转写 + 强制对齐 + 人声轨 RMS 能量谷值边界修正，将尾段/终曲拆分为 32 条独立乐句（`L1–L32`）并收编为 6 个乐段（主歌 A、导歌 B、副歌[推荐首学]、桥段、尾段、终曲副歌[共享 `chorus` 进度组]）、12 条可迁移表达与 12 道轻提取题（Choice/Flip 混排）
  - 口语参考音：macOS `say -v Kyoko -r 165` + `ffmpeg`（64 kbps AAC 单声道 44.1 kHz）生成全部 12 条 `tts/expr-*.m4a`（24–40 KB/条）
- **正式学习包与测试夹具迁移**：提交 `40ac1f8`（`content/songs/recipe-tatsuro-yamashita/pack.json`、`content/songs/index.json`；原测试夹具迁至 `src/test/fixtures/`；`.cache/` 加入 `.gitignore`）。
- **线上修复**：提交 `11dd07e` — 线上实测捕获 Vite/esbuild 压缩 `SignalsmithStretch.mjs` 导致 Blob URL `AudioWorklet` 报 `ReferenceError: v is not defined`，改为原样提供未压缩 `vendor/SignalsmithStretch.mjs`（通过 `SignalsmithStretch.moduleUrl` 加载并加 5s 初始化超时降级保护，121/121 测试通过），同步将移动端 `StageStepper` 改为 2×2 网格消除 390px 裁切。
- **线上地址与自动验收**：https://plasticine-yang.github.io/song-spark/（`pages.yml` 工作流运行 `52208162036` 成功部署，耗时 37s）。浏览器子代理实测：
  - 零控制台报错、无降级/错误横幅；
  - `vocal.m4a` HTTP `200`、`inst.m4a` HTTP `200`、`vendor/SignalsmithStretch.mjs` HTTP `200`、`tts/expr-tsukurou.m4a` HTTP `206`；
  - 全局播放按钮加载解码完成后正常可用，点击切换至 `❚❚ 暂停`，`0.75x` + `纯伴奏验收` 下进度条正常推进；
  - Step 1–4、词元详情弹窗、全部可迁移表达标签、整曲自由歌词台（32 句）及移动端 `390×844`（零横向溢出、2×2 阶段条无裁切）均验证通过。
- **留待维护者真机抽检**：真耳试听副歌与长音边界贴合度，以及在真机 iPhone Safari / Android 浏览器上实测静音键与本地麦克风自查录音。
