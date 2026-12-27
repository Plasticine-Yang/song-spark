# Song Spark MVP 规格书（可开工版）

> 本文档为 `song-spark-mvp` Wayfinder 探索地图（[map.md](./map.md)）的最终交付物，汇总了全部调研报告、人机决策、领域术语表（[GLOSSARY.md](../../GLOSSARY.md)）、架构决策记录（[ADR-0001](../../docs/adr/0001-static-same-origin-dual-stem-audio.md)、[ADR-0002](../../docs/adr/0002-agent-authored-song-pack-and-line-level-sync.md)）以及方案 C 交互原型验证结论。可直接拆分为开发工单进入正式编码。

---

## 1. 产品定位、目标学习者与范围边界

### 1.1 核心定位
- **产品一句话定义**：通过学唱喜欢的歌曲来习得一门语言。**语言学习是目标，学唱是兴趣抓手与验收方式**。
- **目标学习者**：中文母语、零基础至初级（N5–N4）。允许不认识五十音的学习者借助假名注音 + 罗马音起步，但通过渐进撤除脚手架避免沦为“空耳复读机”。
- **多语言可扩展性**：领域模型与**歌曲学习包**核心层保持语言无关；MVP 仅落地「中文母语者通过日语歌学日语」。
- **平台与部署形态**：开源项目 + **GitHub Pages 纯静态 Web 应用**（桌面端优先，兼容移动浏览器）；**运行期零付费 AI/语音 API 与零付费云后端依赖**；所有重加工在离线预处理期由作者 + Coding Agent + 本地免费开源工具完成。

### 1.2 明确 Out of scope（本期不做）

| 类别 | 排除内容 |
| :--- | :--- |
| 发音评测与声乐训练 | 云端/端侧自动发音纠音、打分、五线谱、音高曲线、气息与 KTV 音准训练 |
| 播放与音频取舍 | 升降调（Key Shift）界面、端侧单轨实时 `L-R` 消人声、国内平台外链 iframe 主播放器 |
| 内容生产与导入 | 学习者端自定义导入**歌曲学习包**（BYOS 工作流与校验）、本地 500 MB 词典依赖（`SudachiPy`/`JMdict`） |
| 课程与长期复习 | 独立五十音零基础入门课、完整跨曲间隔复习引擎（SRS）、水平定级测评、下一曲智能推荐 |
| 后端与商业化 | 付费云后端、账号体系与多端同步、会员付费、社交社区、评论与排行榜 |
| 多端与多语种落地 | 原生 iOS/Android App、桌面客户端、非日语语种专属拆解规则落地 |

---

## 2. 领域模型与统一术语

权威定义见 [GLOSSARY.md](../../GLOSSARY.md)。核心实体关系如下：

```mermaid
flowchart LR
  Catalog["精选曲库索引 (SongIndex)"] --> Pack["歌曲学习包 (Song Pack)"]
  Pack --> Audio["音频源 (Audio Source)"]
  Audio --> Vocal["人声轨 (Vocal Stem)"]
  Audio --> Inst["伴奏轨 (Instrumental Stem)"]
  Pack --> Seg["乐段 (Segment)"]
  Seg --> Line["乐句 (Lyric Line)"]
  Line --> Token["词元 (Token · 语言扩展层)"]
  Seg --> Expr["可迁移表达 (Transferable Expression)"]
  Seg --> Recall["轻提取题 (RecallItem)"]
  Line -.-> Rec["自查录音 (Self-Check Recording · 仅内存)"]
```

- **监听模式（Listening Mode）**：通过调节**人声轨**与**伴奏轨**混合比例形成 `完整原唱 / 纯人声清唱 / 微原声导唱 / 纯伴奏验收` 四档切换。
- **注音档位（Reading Aid Level）**：控制注音逐步撤除的三档状态——`起步档`（原文+假名+罗马音）、`进阶档`（原文+假名）、`原生档`（零注音）。
- **学习闭环阶段（Learning Stage）**：单**乐段**内的四步轻引导轨道——`听感入场 → 精学拆解 → 轻提取自测 → 跟唱验收`（不强制锁关）。

---

## 3. 信息架构与核心界面设计（方案 C · 闯关微课卡片流）

经真实曲目「RECIPE（レシピ）」3 方案原型实测（[工单 07](./issues/07-core-learning-ui-prototype.md)），MVP 锁定 **方案 C · 闯关微课卡片流** 作为主界面骨架，并补齐原型暴露出的 3 项体验改进。

### 3.1 精选曲库首页（Catalog）
- 按**多曲库卡片网格**设计，首版上线 **1 首完整精加工样板曲：山下達郎「RECIPE（レシピ）」**，后续按标准流水线平滑追加。
- 每张曲目卡片展示：歌名、歌手、语速与入门难度标签（如 `N5–N4 · 抒情中慢板`）、预估时长、本地乐段通关进度（如 `2/5 段已通关`）。
- 顶部提供「我的收藏」抽屉入口（跨曲目汇总已收藏的**可迁移表达**与**乐句**，支持一键导出）。

### 3.2 单曲学习工作台（Guided Card Flow）
- **左侧章节导航栏（乐段 Rail，桌面端宽 ~248px）**：
  - 展示全曲切分出的 4–6 个**乐段**（**推荐首学的副歌置顶**并标 `推荐首学`），每项显示句数与通关徽标（如 `去罗马音 · 纯伴奏通关`）。
  - 底部固定入口：`☰ 整曲自由歌词台` 一键切换、`★ 单曲收获卡` 按钮、`← 返回曲库`。
- **右侧「一步一卡」聚焦画布**：
  - 顶部为 4 步轻引导条（`1 听感入场` → `2 精学拆解` → `3 轻提取自测` → `4 跟唱验收`），无强制锁关，随时跳转。
  - **贯穿各步的轻量全局播放控制条（原型改进项 ①）**：固定于画布底端或顶部紧凑条，常驻播放/暂停、进度拖动条、`0.6x / 0.75x / 0.9x / 1.0x` 倍速、四档**监听模式**、循环开关（`顺序 / 单句 / 乐段`），避免切换步骤后丢失控音能力。
  - **Step 1 · 听感入场**：简洁乐段简介、进度可视化、本段乐句清爽预览（可点句播、可切换**注音档位**）、主按钮「听完了，开始逐句拆解 →」。
  - **Step 2 · 精学拆解（原型改进项 ②）**：
    - 单句居中轮播（`← 上一句` / `下一句 →` + 一键 `0.75x 纯人声循环`），**卡片内提供快捷注音档位切换按钮**（`起步 / 进阶 / 原生`）。
    - 同屏展示带 `<ruby>` 振假名的词元块（点击任意词块弹出/展开原型、词性、变形与简明释义）、自然意译、结构直译（显式补出 `[を]`/`[が]` 等省略助词）及 `lyricNotes` 特殊标记徽章。
    - 下方提供标签/胶囊切换，**可浏览本乐段全部 2–4 条可迁移表达**（修复原型中按句轮显易漏看的问题），每条支持播放离线口语参考音与 `☆ 收藏`。
  - **Step 3 · 轻提取自测**：独立测验卡片，支持 `听音点选（Choice）` 与 `遮挡翻牌自测` 双模式切换（零日文输入法门槛），提供原声回放与温和的降注音提示。
  - **Step 4 · 跟唱验收**：高对比度深色提词器 + 三档一键挑战预设（`0.75x 原唱热身` / `1.0x 微导唱·去罗马音` / `1.0x 纯伴奏·零注音`）+ 本地**自查录音**对比模块 + 3 项无分数自检清单。
- **整曲自由歌词台（逃生舱）**：展示全曲所有**乐句**，支持无约束点击播放、单句循环、词元拆解与临时偷看（Peek）。
- **移动端适配（≤ 860px）**：左侧章节 Rail 收折为顶部可横向滑动的乐段条；单句卡与控制条垂直堆叠，保证触控热区 ≥ 40px。

---

## 4. 核心学习闭环与教学脚手架

基于二语习得研究（[03 调研报告](./research/03-song-language-learning-patterns-research.md)）与 [工单 05](./issues/05-core-learning-loop-and-pedagogy.md)：

1. **乐段切片与副歌先行**：每段 4–8 句，默认推荐从重复率最高、情绪记忆点最强的副歌起步（5–10 分钟完成首轮正反馈）；重复出现的相同副歌共享学习进度。
2. **「先理解/去旋律慢速听清 → 再主动提取 → 后跟唱」**：化解初学新歌词时的旋律+语言双任务认知负荷。
3. **三档注音阶梯 + 点按偷看（Peek）**：
   - `起步档`：原文 + 假名注音（振り仮名）+ 罗马音
   - `进阶档`：原文 + 假名注音
   - `原生档`：零注音
   - 译文默认展示自然意译（可切换为结构直译或隐藏）；降低**注音档位**或隐藏译文时，轻点单句可临时浮现注音与直译，消除撤梯子焦虑。
4. **歌词特殊现象一等公民**：离线预处理阶段显式标注 `当て字/义训`、`省略助词`、`口语缩约`、`歌词倒装/语体差异`、`双关修辞/外来语`。
5. **可迁移日常表达**：每乐段精选 2–4 个脱离歌词仍高频实用的表达/句型，配脱离歌词的日常口语例句 + 极短离线标准口语参考音（macOS `Kyoko`）。逐句歌词本身不另配 TTS 朗读轨，直接复用原曲**人声轨** 0.75x 慢放。
6. **低焦虑毕业验收**：不设分数与榜单；勾选 3 项自检清单即点亮本段通关与最高挑战徽标（如 `去罗马音 · 纯伴奏通关`）。全部核心乐段通关后解锁全曲验收与「单曲收获卡」。

---

## 5. 音频播放引擎与本地自查录音规格

核心架构见 [ADR-0001](../../docs/adr/0001-static-same-origin-dual-stem-audio.md) 与 [01 调研报告](./research/01-audio-source-and-playback-feasibility.md)。

### 5.1 双轨混音与变速不变调
- **双轨资产**：每首歌离线分离并严格对齐 `vocal.m4a`（**人声轨**）与 `inst.m4a`（**伴奏轨**），编码为 **AAC-LC 96–128 kbps `.m4a`**（兼顾 Safari 18.4 以前不支持 Ogg Opus 的历史限制）。
- **单 `AudioContext` 同步路由**：双 `AudioBufferSourceNode` 在同一 `ctx.currentTime` 启动，分别接入 `GainNode` 以 15–50 ms 交叉淡化，实现四档**监听模式**零漂移无缝切换：
  - `full`（完整原唱）：`vocal = 1.0, inst = 1.0`
  - `vocal`（纯人声清唱）：`vocal = 1.0, inst = 0.0`
  - `guide`（微原声导唱）：`vocal = 0.3, inst = 0.9`
  - `inst`（纯伴奏验收）：`vocal = 0.0, inst = 1.0`
- **变速不变调**：在混音总线**之后**挂载**单一** `Signalsmith Stretch`（MIT / WASM + `AudioWorklet`）节点，支持 `0.5x–1.25x`（预设档位 `0.6x / 0.75x / 0.9x / 1.0x`），省一半 CPU 且零双轨相位漂移。歌词时间轴高亮同步须调用节点延迟 API（`.latency()` / `.outputLatency()`）进行补偿。
- **循环与内存回收**：支持单句循环、乐段循环、自定义 A–B 循环；切歌时必须断开旧节点并置空 `AudioBuffer`（4 分钟双轨未压缩 32-bit Float PCM 约占 170–185 MB，严控 iOS Safari 内存超限重载风险）。若设备不支持 `AudioWorklet`，提供单轨 `<audio preservesPitch>` 降级提示。

### 5.2 本地自查录音（`MediaRecorder`）
- **录制粒度**：支持针对当前**乐句**或当前**乐段**伴随任意监听模式（推荐原唱 / 微导唱 / 纯伴奏）本地录制。
- **动态 MIME 与时长修复**：运行时遍历 `MediaRecorder.isTypeSupported()`（优先 `audio/mp4`，兼容 `audio/webm;codecs=opus` 等）；回放前统一 `decodeAudioData()` 解码为内存 `AudioBuffer`，彻底绕开 Chrome WebM 缺失时长元数据导致无法 seek 的问题。
- **耳机 / 外放开关**：
  - `已戴耳机（默认推荐）`：请求 `echoCancellation: false, noiseSuppression: false, autoGainControl: false`，保留轻声假名辅音（h/s/t）与长音动态；
  - `外放模式`：开启 AEC/NS/AGC 防止原曲串音。
- **跨端兼容兜底**：
  - 提供「原声参考 / 我的录音 / 对比叠听」一键切换，配 **`±500 ms` 手动偏移微调滑块**（偏好按设备保存在 `localStorage`）；
  - Safari/iOS 16.4+ 做特性检测后切换 `navigator.audioSession.type`（纯播放 `playback` ↔ 边播边录 `play-and-record`）；
  - UI 明确提示蓝牙耳机同时输出+录音会触发系统 HFP 电话音质降级，建议改用设备内置麦克风作为输入。
- **隐私边界**：录音数据仅留存当前会话内存，不上传服务器、不持久化磁盘。

---

## 6. 歌曲学习包（Song Pack）数据契约与离线精加工流程

核心架构见 [ADR-0002](../../docs/adr/0002-agent-authored-song-pack-and-line-level-sync.md) 与 [工单 06](./issues/06-song-pack-schema-and-authoring-pipeline.md)。

### 6.1 曲库索引与学习包契约（`schemaVersion: 1`）

```ts
// content/songs/index.json
export interface SongIndexV1 {
  schemaVersion: 1;
  songs: Array<{
    id: string;                 // e.g. "recipe-tatsuro-yamashita"
    packPath: string;           // e.g. "content/songs/recipe-tatsuro-yamashita/pack.json"
    title: string;
    artist: string;
    targetLang: 'ja';
    levelHint: string;          // e.g. "N5–N4 · 抒情中慢板"
    durationSec: number;
    estimatedMinutes: number;
    segmentCount: number;
  }>;
}

// content/songs/<song-id>/pack.json
export interface SongPackV1 {
  schemaVersion: 1;
  id: string;
  targetLang: 'ja';             // 语言无关核心字段，后续可扩展 'en' | 'ko' 等
  title: string;
  artist: string;
  subtitle?: string;
  levelHint: string;
  durationSec: number;
  defaultSegmentId: string;     // 推荐首学乐段（通常为 chorus）
  media: {
    releaseTag: string;         // e.g. "song-media"
    archiveFile: string;        // e.g. "recipe-tatsuro-yamashita.tar.gz"
    sha256: string;             // 构建期硬校验
    vocalFile: string;          // 解压后相对路径，e.g. "vocal.m4a"
    instFile: string;           // 解压后相对路径，e.g. "inst.m4a"
  };
  segments: SegmentV1[];
}

export interface SegmentV1 {
  id: string;
  shortLabel: string;           // e.g. "副歌"
  title: string;
  desc: string;
  recommended?: boolean;
  sharedProgressGroup?: string; // 重复副歌共享通关状态
  startSec: number;
  endSec: number;
  lines: LyricLineV1[];
  expressions: TransferableExpressionV1[];
  recallItems: RecallItemV1[];
}

export interface LyricLineV1 {
  id: string;
  startSec: number;             // MVP 强制验收粒度：逐句时间轴
  endSec: number;
  naturalZh: string;            // 自然意译
  literalZh: string;            // 结构直译（显式补全 [を]/[が] 等省略助词）
  lyricNotes?: Array<{
    tag: '当て字/义训' | '省略助词' | '口语缩约' | '动词变形' | '助词用法' | '歌词修辞' | '语体提示' | '外来语' | '重复强化' | string;
    text: string;
  }>;
  tokens: JaTokenV1[];          // 语言扩展层
}

export interface JaTokenV1 {
  surface: string;
  reading: string;              // 实际唱出的假名（含当て字修正）
  romaji: string;
  lemma: string;                // 辞书原型
  pos: string;
  glossZh: string;
  conjugation?: string;
  highlight?: boolean;
  atejiNote?: string;           // 当表面汉字与实际唱音不同时填写
  startSec?: number;            // 预留：未来升级逐词卡拉 OK 扫字
  endSec?: number;
}

export interface TransferableExpressionV1 {
  id: string;
  jp: string;
  reading: string;
  romaji: string;
  meaningZh: string;
  usageNote: string;
  dailyExampleJp: string;
  dailyExampleReading: string;
  dailyExampleZh: string;
  ttsFile: string;              // 归档包内相对路径，e.g. "tts/expr-tsukurou.m4a"
}

export interface RecallItemV1 {
  id: string;
  lineId: string;
  type: 'choice' | 'flip';
  promptJpWithBlank: string;
  targetSurface: string;
  targetReading: string;
  targetMeaningZh: string;
  options: Array<{ label: string; reading: string; isCorrect: boolean }>;
}
```

### 6.2 零付费离线精加工流水线（新增一首歌的标准 SOP）

1. **人声/伴奏分离**（`uv` 隔离环境）：运行 `python-audio-separator`（优先 `BS-RoFormer` / `MelBand RoFormer`，追求速度可切 `htdemucs`）分离对齐双轨；`ffmpeg` 编码为 AAC-LC `.m4a`（96–128 kbps）。
2. **语言内容精修**（由 Coding Agent 完成）：基于原始歌词与语境直接产出分词、`振り仮名`、罗马音、`atejiNote`、`lyricNotes`、自然意译/结构直译、每段 2–4 条**可迁移表达**及提取题；同时导出修正过当て字与展开重复行的「对齐用唱音文本」。*(MVP 不安装 `SudachiPy` 及 500 MB 离线词典，避免维护成本与 CC BY-SA 4.0 传染性许可负担。)*
3. **逐句强制对齐**：运行 `stable-ts`（`float32` 或 MLX，禁用 MPS `float16` + `demucs=True` 混用）对「分离人声轨 + 唱音文本」生成逐句 `startSec`/`endSec`，抽检副歌与长音边界。
4. **日常例句口语参考音**：macOS 内置 `say -v Kyoko -r 165` + `ffmpeg` 编码为 `tts/<expr-id>.m4a`（64 kbps AAC，~25–40 KB/条）。
5. **打包与校验上传**：打成单个 `<song-id>.tar.gz`（内含 `vocal.m4a`、`inst.m4a` 与 `tts/*.m4a`，目标 ~6–8 MB/首），计算 `sha256` 写入 `pack.json` 与 `index.json`，上传至 GitHub 专用 Release `song-media`；维护者试听终审后提交纯文本变更。

---

## 7. 本地状态持久化、收藏与导出规格

### 7.1 `localStorage` 结构（Key: `song-spark:v1`）

```ts
export interface PersistedStateV1 {
  storageVersion: 1;
  preferences: {
    readingAid: 'starter' | 'intermediate' | 'native';
    translationMode: 'natural' | 'literal' | 'hidden';
    headphoneMode: boolean;
    recordingOffsetMs: number;  // [-500, 500]
  };
  progress: Record<string, {    // key: songId
    segments: Record<string, {  // key: segmentId or sharedProgressGroup
      checklist: [boolean, boolean, boolean];
      completedAt?: string;
      highestBadge?: string;    // e.g. "去罗马音 · 纯伴奏通关"
    }>;
  }>;
  collections: {
    expressions: Array<{ songId: string; segmentId: string; exprId: string; savedAt: string }>;
    lines: Array<{ songId: string; segmentId: string; lineId: string; savedAt: string }>;
  };
}
```

### 7.2 纯前端一键导出
- **Markdown 学习笔记（`.md`）**：按歌曲标题分节，输出已收藏的**可迁移表达**（日语、假名、罗马音、中文含义、用法提示、日常例句）与**乐句**（日语原文、自然意译、结构直译）。
- **Anki 制表符文本（`.tsv`，UTF-8）**：无表头、`Front\tBack` 两列，制表符/换行安全转义，正面含日语表达与假名注音，背面含中文含义 + `<br>` + 用法说明 + 日常例句。

---

## 8. 前端工程技术栈、目录结构与 CI/CD

### 8.1 技术选型
- **构建与 UI**：`Vite` + `React` + `TypeScript` + `Tailwind CSS` + `pnpm`（`vite.config.ts` 配置相对 `base` 兼容 GitHub Pages 子路径）。
- **状态管理**：`Zustand`（播放高频 `currentTime` 由音频引擎独立订阅或轻量 `ref`/局部状态更新，避免整页重渲染）。
- **音频DSP**：`signalsmith-stretch`（MIT，WASM + `AudioWorklet`）+ 原生 `Web Audio API` + `MediaRecorder`。
- **校验与测试**：`Vitest` 单元测试（覆盖 `SongPackV1` Schema 校验、挑战徽标计算、导出格式化、`localStorage` 迁移与边界容错）。

### 8.2 推荐目录结构

```text
song-spark/
├── .github/workflows/pages.yml      # 同步校验媒体 → 校验学习包 → 测试构建 → 部署 Pages
├── content/songs/
│   ├── index.json                   # 曲库目录索引（入 Git）
│   └── recipe-tatsuro-yamashita/
│       └── pack.json                # 纯文本学习包（入 Git）
├── public/media/                    # 构建期从 Release 解压至此（写入 .gitignore）
├── scripts/
│   ├── sync-song-media.mjs          # 参考 Plasticine-Yang/skills 拉取 tar.gz + sha256 校验解压
│   └── validate-song-packs.mjs      # 强校验 schemaVersion、时间轴、音频引用完整性
├── src/
│   ├── audio/                       # 双轨混音引擎、Signalsmith Stretch 封装、MediaRecorder 自查录音
│   ├── domain/                      # SongPack 类型与纯函数（校验、进度/徽标、Markdown/TSV 导出）
│   ├── store/                       # Zustand store + localStorage v1 持久化
│   └── features/
│       ├── catalog/                 # 精选曲库首页
│       ├── study/                   # 方案 C 闯关微课卡片流 + 整曲自由歌词台
│       ├── player/                  # 贯穿各步的紧凑全局播放/循环控制条
│       └── collection/              # 「我的收藏」抽屉、单曲收获卡与导出
└── docs/adr/                        # ADR-0001, ADR-0002
```

### 8.3 构建期强校验与平台限制
- **为何必须构建期同步**：实测 `github.com/.../releases/download/...`（302）及 `release-assets.githubusercontent.com`（200）均不返回 `Access-Control-Allow-Origin` 响应头，浏览器端直接 `fetch()` 会被 CORS 拦截。打进 GitHub Pages 产物后为 100% 同源资源。
- **硬拦截条件**：`song-media` 归档包缺失、`sha256` 校验不匹配、`schemaVersion` 不兼容或音频引用断链时，`pages.yml` 直接构建失败阻止部署。
- **体积预算**：留意 GitHub Pages 站点总产物 **~1 GB 软上限**（每首双轨+TTS 归档约 6–8 MB）。
- **合规责任留档**：开源免费、非商业化在著作权法下并不自动豁免版权；公开托管商业日文歌音频与完整歌词存在收到权利人 DMCA 下架通知的风险，选曲与发布范围由项目维护者自行把控。

---

## 9. 原型收尾与 MVP 实施里程碑

> **抛弃式原型处理**：3 方案抛弃式原型源码已归档至独立分支 `archive/prototype-ui-variants`（不含音频二进制），`main` 分支已清理干净；开发时仅参考方案 C 交互结论，**绝不直接将原型代码晋升为生产代码**。

### 推荐开发切片（可直接转为实现工单）
1. **工程脚手架与构建管线**：初始化 `Vite + React + TS + Tailwind + Zustand + Vitest`，实现 `validate-song-packs.mjs`、`sync-song-media.mjs` 与 `.github/workflows/pages.yml`。
2. **样板曲真实离线精加工**：用 `uv` 隔离环境对山下達郎「RECIPE（レシピ）」执行真实双轨分离（`python-audio-separator`）+ `stable-ts` 逐句对齐 + `Kyoko` 例句音频，上传 `song-media` Release 并入库 `pack.json`。
3. **双轨音频引擎与自查录音模块**：实现单 `AudioContext` 四档混音、`Signalsmith Stretch` 变速不变调与延迟补偿、`MediaRecorder` 动态 MIME / 内存解码 / `±500 ms` 偏移与 `audioSession` 兼容。
4. **方案 C 核心工作台**：完成左侧乐段章节 Rail、顶部 4 步条、贯穿式轻量控制条、Step 1–4 卡片（含 Step 2 卡内注音切换与全部表达浏览）及整曲自由歌词台。
5. **曲库首页、持久化与导出**：完成多曲库首页卡片、`localStorage` v1 持久化、「我的收藏」抽屉、单曲收获卡及 `.md` / `.tsv` 导出。
6. **跨端兼容与上线验收**：桌面 Chrome/Safari/Edge 及 iOS Safari 静音键/内存释放/蓝牙 HFP 提示实测，完成 GitHub Pages 首次发布。
