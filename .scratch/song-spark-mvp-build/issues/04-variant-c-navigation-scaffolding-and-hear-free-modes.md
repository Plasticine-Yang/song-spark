# 04: 实现方案 C 乐段导航骨架、注音脚手架与 Step 1 听感入场 / 整曲自由歌词台

**Spec:** [spec.md](../../song-spark-mvp/spec.md)（第 3、4 节）· 参考归档分支 `archive/prototype-ui-variants` 的方案 C 结构结论

**What to build:** 学习者进入一首歌后，看到以方案 C（闯关微课卡片流）为核心的单曲工作台：左侧乐段章节导航（推荐首学的副歌置顶）、顶部 4 步无锁关进度条、三档**注音档位**（起步/进阶/原生）与双层译文（自然意译/结构直译/隐藏）及点按单句临时偷看（Peek）；可完整体验 **Step 1 听感入场** 卡片，并随时一键切换至**整曲自由歌词台**自由点句浏览与点击词块查看详情。

**Blocked by:** 01: 初始化工程骨架、学习包契约校验与曲库首页到单曲壳层通路

**Status:** done

- [x] 搭建方案 C 桌面端布局（左侧乐段章节导航栏 + 右侧聚焦画布）及移动端响应折叠（小屏将乐段导航收折为顶部横向滑动条）
- [x] 推荐首学乐段（副歌）置顶显示并标注「推荐首学」，顶部 4 步**学习闭环阶段**条不强制锁关、随时自由跳转
- [x] 实现三档**注音档位**（`起步档` 原文+`<ruby>`假名+罗马音 / `进阶档` 原文+`<ruby>`假名 / `原生档` 零注音）、双层译文切换（自然意译/结构直译/隐藏）与低注音或隐藏译文时的点按临时偷看（Peek）
- [x] 实现 Step 1 听感入场卡片（乐段简介、清爽乐句列表、快捷注音切换与主行动按钮进入 Step 2）及「整曲自由歌词台」逃生舱（展示全曲所有**乐句**，支持点句定位、点词高亮与偷看）
- [x] 单元测试覆盖默认首学乐段定位、三档注音渲染规则、Peek 临时展开状态与自由台/引导态切换逻辑

## Comments

- Merged into `feat/song-spark-mvp` at `84955c2d1f6254921024ddf7005c3f4695212614` (impl commit `49f1116`).
- Post-review fixes merged at `1e7b4aa39a9c203db92de2fa61d67d04b6d2b41d` (commit `52a0ae4`): wired `Step1HearCard` & `FreeLyricsView` to `getAudioEngine()`, live engine loop state, and `useActiveLineId`; added `StudyWorkbench` integration test; fixed `SegmentRail` `aria-label="乐段导航"` and `返回微课引导` copy; shared `READING_AID_LABELS` and `getDefaultSegment`; added `TokenLine` dark surface variant.
- Verified with `pnpm test` (19/19 files, 119/119 tests) and `pnpm build`.
