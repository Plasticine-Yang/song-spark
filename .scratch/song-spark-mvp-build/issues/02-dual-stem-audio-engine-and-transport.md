# 02: 实现双轨音频播放引擎、变速不变调与贯穿式播放控制条

**Spec:** [spec.md](../../song-spark-mvp/spec.md)（第 5 节）· [ADR-0001](../../../docs/adr/0001-static-same-origin-dual-stem-audio.md)

**What to build:** 学习者在单曲学习工作台的任意阶段都能通过贯穿各步的紧凑播放控制条收听歌曲，自由无缝切换四档**监听模式**（完整原唱 / 纯人声清唱 / 微原声导唱 / 纯伴奏验收），在 `0.5x–1.25x`（快捷档 `0.6x / 0.75x / 0.9x / 1.0x`）下变速不变调播放并保持毫秒级歌词时间同步，以及使用顺序、单句、乐段与自定义 A–B 循环。

**Blocked by:** 01: 初始化工程骨架、学习包契约校验与曲库首页到单曲壳层通路

**Status:** done

- [x] 基于单 `AudioContext` 同步调度严格对齐的**人声轨**与**伴奏轨**，通过 `GainNode` 15–50 ms 交叉淡化实现四档**监听模式**零漂移无缝切换（不实现端侧 `L-R` 消人声与升降调界面）
- [x] 在混音总线后接入单一 `signalsmith-stretch`（WASM + `AudioWorklet`）节点实现 `0.5x–1.25x` 变速不变调，并结合节点延迟查询补偿当前播放时间上报；浏览器不支持 `AudioWorklet` 时给出明确降级提示与单轨 `preservesPitch` 兜底
- [x] 支持顺序播放、单句循环、乐段循环与自定义 A–B 区间无缝循环，以及切歌/卸载时主动断开节点并释放旧 `AudioBuffer` 内存
- [x] 高频播放进度更新与 React 状态解耦（不触发整页重渲染），在单曲壳层渲染贯穿各步的紧凑播放/拖动/倍速/监听模式/循环控制条
- [x] 单元测试覆盖四档增益映射、循环边界回跳、延迟补偿计算与切歌资源释放逻辑（附轻量合成测试音频夹具验证端到端加载）

## Comments

- Merged into `feat/song-spark-mvp` at `1899b1d42d7b07be59d156a84a7c71c413c4f838` (impl commit `94775aa`).
- Post-review fixes merged at `1e7b4aa39a9c203db92de2fa61d67d04b6d2b41d` (commit `52a0ae4`): RIFF/WAVE duration parsing for degraded `<audio>` fallback in `loadFromBuffers`, `import.meta.env.DEV` guard on `加载演示音轨` button in `GlobalPlayerBar`, and `getDefaultSegment` reuse.
- Verified with `pnpm test` (19/19 files, 119/119 tests) and `pnpm build` (`SignalsmithStretch` bundled cleanly).
