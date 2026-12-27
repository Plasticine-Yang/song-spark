# 06: 实现 Step 3 轻提取自测（听音点选 Choice 与遮挡翻牌）

**Spec:** [spec.md](../../song-spark-mvp/spec.md)（第 3.2、4 节）

**What to build:** 学习者进入 Step 3 卡片后，无需使用日文输入法，即可在 15–30 秒内通过「听音点选补全（Choice）」或「遮挡翻牌自测（Flip）」检验是否真正听懂并记住了本乐段的关键表达，随时重听对应**乐句**原声，并在停留在 `起步档` 时收到温和的“尝试切到进阶档去罗马音”提示。

**Blocked by:** 02: 实现双轨音频播放引擎、变速不变调与贯穿式播放控制条, 04: 实现方案 C 乐段导航骨架、注音脚手架与 Step 1 听感入场 / 整曲自由歌词台

**Status:** done

- [x] 实现 Step 3 轻提取测验卡，支持在 `Choice`（听音点选预设选项）与 `Flip`（遮挡翻牌自测）两种模式间自由切换，全程零日文打字门槛
- [x] 每道题关联对应**乐句**并支持一键播放该句原声；`Choice` 模式提供即时正误反馈与释义揭晓，`Flip` 模式支持点击翻转核对读音与含义
- [x] 当学习者当前仍处于 `起步档` 时显示非阻塞温和提示与一键切至 `进阶档` 按钮，支持题目切换与完成后平滑进入 Step 4
- [x] 单元测试覆盖 Choice 判题、Flip 翻转状态、题序导航及基于 `readingAid` 的降级提示逻辑

## Comments

- Merged into `feat/song-spark-mvp` at `7650065a8ce81db62b8d316792089325c951c425` (impl commit `9c06cc8`).
- Verified alongside post-review fixes (`1e7b4aa39a9c203db92de2fa61d67d04b6d2b41d`): `pnpm test` (19/19 files, 119/119 tests) and `pnpm build`.
