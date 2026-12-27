# 07: 实现 Step 4 提词器跟唱、本地自查录音对比与无分数毕业验收

**Spec:** [spec.md](../../song-spark-mvp/spec.md)（第 3.2、4、5.2 节）

**What to build:** 学习者在 Step 4 卡片中看着高对比度跟唱提词器，用三档一键挑战预设（`0.75x 原唱热身` / `1.0x 微导唱·去罗马音` / `1.0x 纯伴奏·零注音`）逐步跟唱整段，可随时在浏览器本地录制单句或整段**自查录音**并与原声一键切换/叠听对比，最后勾选 3 项无分数自检清单点亮本乐段通关及最高挑战徽标（重复副歌自动共享进度）。

**Blocked by:** 02: 实现双轨音频播放引擎、变速不变调与贯穿式播放控制条, 04: 实现方案 C 乐段导航骨架、注音脚手架与 Step 1 听感入场 / 整曲自由歌词台

**Status:** done

- [x] 实现 Step 4 高对比度同步高亮提词器与三档一键跟唱预设，联动音频引擎的倍速、**监听模式**与**注音档位**
- [x] 实现本地 `MediaRecorder` **自查录音**模块：动态探测 `isTypeSupported()`，统一 `decodeAudioData` 解码入内存回放以绕开 Chrome WebM 时长缺失，提供「已戴耳机（关 AEC/NS/AGC）」与「外放（开 AEC）」开关、`±500 ms` 录音偏移微调、原声/自录/对比叠听一键切换、Safari/iOS 16.4+ `navigator.audioSession` 特性检测切换，以及蓝牙 HFP 音质降级友好提醒
- [x] 录音数据严格仅留存当前会话内存，不上传也不写入磁盘，权限拒绝或非安全上下文时给出清晰可恢复提示
- [x] 实现 3 项无分数自检清单与乐段通关确认，按当前挑战状态生成最高挑战徽标（如「去罗马音 · 纯伴奏通关」），并正确支持 `sharedProgressGroup` 重复副歌共享通关进度
- [x] 单元测试覆盖挑战预设联动、最高挑战徽标计算、重复副歌共享进度规则与 MIME 候选探测逻辑

## Comments

- Merged into `feat/song-spark-mvp` at `568e10a3a48a1dc77b489f5420fcc5b796588e04` (impl commit `ae0e6a1`).
- Post-review fixes merged at `1e7b4aa39a9c203db92de2fa61d67d04b6d2b41d` (commit `52a0ae4`): `SelfCheckRecorder` now saves & restores previous `audioEngine` loop config around temporary `'ab'` override; `Step4SingCard` requires all 3 checklist items before enabling graduation and `completeSegment` preserves checklist state; `TeleprompterPanel` reuses `TokenLine` (dark surface), `READING_AID_LABELS`, and `formatTimeSec`; `selfCheckRecorder` reuses `clampRecordingOffsetMs`.
- Verified with `pnpm test` (19/19 files, 119/119 tests) and `pnpm build`.
