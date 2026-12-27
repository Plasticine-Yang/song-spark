# 离线日语歌曲拆解、时间轴对齐与人声分离开源工具链调研

> 对应工单：[`02-offline-song-pack-toolchain-research.md`](../issues/02-offline-song-pack-toolchain-research.md)
> 目标环境：macOS（含 Apple Silicon M1–M4）本地预处理期 + Coding Agent 精修，运行期零付费 AI/语音 API 与零付费云后端依赖。

## 结论速览（Executive Summary）

- **最可行的离线零付费工具链组合**：
  1. **人声/伴奏分离**：首选 `python-audio-separator`（MIT 包装层，支持 `BS-RoFormer` / `MelBand RoFormer` 与 `htdemucs`，Apple Silicon 可走 MPS/CoreML），快速批量兜底选 `htdemucs` / MLX 移植版；官方 `facebookresearch/demucs` 已于 **2025-01-01 归档只读**，但算法和权重仍可用。
  2. **歌词来源与强制对齐**：公开歌词可先用 LRCLIB API 检索 LRC/ELRC 草稿（**需注意众包歌词版权边界**）；本地对齐以 **`stable-ts`（`.align()`，MIT）为主力**，必要时辅以 `MFA`（`japanese_mfa`）或歌唱专用 `SOFA`（**日语社区模型标注禁止商用**），避免使用已失修的 `aeneas` 和 CTranslate2 不支持 MPS 的 `WhisperX` 默认链路。
  3. **形态学初处理**：离线首选 **`SudachiPy`（Apache-2.0）** 或 **`fugashi` + `unidic-lite`/`unidic`（MIT/BSD）**；`kuromoji.js`（已多年未更新且解压词典达 ~100 MB）不适合纯静态 Web 运行期；`pykakasi` 为 **GPL-3.0-or-later**，仅作离线辅助、避免直接打包进闭源/宽松许可分发物。
  4. **词典校验**：**`JMdict` / `jmdict-simplified`（CC BY-SA 4.0）** 最适合校验词性、汉字-假名搭配与原型 ID，但**标准 JMdict 不含中文释义**；中文释义可结合 `Kaikki.org`（中文 Wiktionary 提取，CC BY-SA / GFDL）或开源社区 `jmdict-cn` / `jitendex-yomitan-zh`（CC BY-SA 4.0），同时须由 Agent 按歌词语境复核并遵守署名与相同方式共享（ShareAlike）义务。
- **关键工程约束**：
  - **先分离再对齐不是万能灵药**：去伴奏可显著减少配乐干扰，但分离伪影（相位抵消、乐器残留、音乐噪声）可能畸变辅音；对**当て字**（特殊注音）歌曲，必须先由 Agent 修正为**实际唱出的假名/罗马音文本**再送入对齐器。
  - **音频压缩与 Safari 兼容**：Safari **18.4**（2025 年 3 月）才原生支持 Ogg Opus；面向中国大陆仍包含旧版 iOS 用户的静态 Web 分发，建议提供 `.m4a`（AAC-LC）或 `.mp3` 作为兼容兜底。

---

## 1. 逐句/逐字时间轴获取与强制对齐

### 1.1 公开免费同步歌词数据源与开放格式标准

| 项目 / 标准 | 一手来源 | 关键特性与日语覆盖 | 许可 / 风险提示 |
| :--- | :--- | :--- | :--- |
| **LRCLIB** | [tranxuanthang/lrclib](https://github.com/tranxuanthang/lrclib)<br>[lrclib.net/docs](https://lrclib.net/docs) | Rust（Axum）+ SQLite 开源歌词库；免费免 API Key（匿名访问限流较严），开启 CORS（`Access-Control-Allow-Origin: *`）；核心接口包括 `GET /api/get`（按曲名/歌手/专辑/±2s 时长精确匹配）、`GET /api/search`（最多 20 条）、`GET /api/v2/search`（轻量元数据预览）、`POST /api/publish`；官方提供 `.sqlite3` 数据库快照（全文索引 Tantivy 约 1–2 GB）。请求需携带 `User-Agent`（或浏览器受限时用 `X-User-Agent` / `Lrclib-Client`）。日语涵盖较多 J-Pop 与动漫 OST，但**无官方分语种覆盖率统计面板**。 | 服务端代码为 **MIT License**；但数据库内容系用户众包上传，**歌词文本本身仍受底层音乐版权/出版权约束**，商业分发前需自行合规评估。 |
| **LRC / Enhanced LRC (A2 Extension)** | [Wikipedia: LRC (file format)](https://en.wikipedia.org/wiki/LRC_(file_format)) | 标准 LRC 为行级 `[mm:ss.xx]`；Enhanced LRC（A2 扩展）在行内用 `<mm:ss.xx>` 标注逐字/逐音节时间戳（部分现代实现兼容毫秒 `.xxx`）。例：`[00:12.00]<00:12.00>I <00:12.30>see ...`。不支持 ELRC 的播放器通常可忽略尖括号标签并回退至行级同步。 | 开放事实标准，无专利/授权限制；无官方统一 RFC，解析器需容错空格、闭合标签及 2/3 位小数秒。 |

### 1.2 本地开源音频-歌词强制对齐工具对比

> **背景基线**：MIR 领域（如 ISMIR / MIREX）常用**平均绝对误差（AAE）**、**中位绝对误差（MedAE）**及 **300 ms（0.3 s）容差内正确比例**衡量对齐精度。例如 Spotify 的对比学习多语言歌词对齐研究（Durand et al., ICASSP 2023，[arXiv:2306.07744](https://arxiv.org/abs/2306.07744)）在 Jamendo 数据集上将 AAE 压至 **0.2 秒以下**，可作为衡量歌唱对齐质量上限的参考标尺。

| 工具 | 一手来源与维护状态 | 许可协议 | 日语歌唱对齐能力（粒度/机制） | Apple Silicon macOS 可行性与主要坑点 |
| :--- | :--- | :--- | :--- | :--- |
| **`stable-ts`** | [jianfch/stable-ts](https://github.com/jianfch/stable-ts)（活跃） | **MIT** | 提供 `.align(audio, text, language="ja")` 对已知歌词做强制对齐，并内置 `demucs=True` 预处理与 `.refine()` 边界精修；输出词/字符级 JSON、SRT/VTT。 | 支持 `device="mps"` 与 MLX 后端。**坑点**：MPS 上使用 `float16` 与 `demucs=True`/重采样混合运行时易出现 `f16`/`f32` dtype 不匹配报错；建议先独立做人声分离，再以 `float32`（或 MLX/CPU 回退）跑 `align()`。Whisper 基于语音训练，遇到转音、长音拖腔或极快副歌时仍会漂移。 |
| **`WhisperX`** | [m-bain/whisperX](https://github.com/m-bain/whisperX)（活跃） | **BSD-2-Clause**（外部对齐模型需单查许可） | ASR + Wav2Vec2 CTC 强制对齐；源码将日语归为无空格语言（`LANGUAGES_WITHOUT_SPACES = ["ja", "zh"]`），**默认缺乏开箱即用的官方日语 Wav2Vec2 对齐包**，需显式传入社区模型（如 `jonatasgrosman/wav2vec2-large-xlsr-53-japanese`）并强制 `--language ja`，开启 `return_char_alignments=True` 获字符级时间戳。 | **重大坑点**：核心 ASR 依赖的 CTranslate2（`faster-whisper`）**不支持 Apple Silicon MPS**，传 `--device mps` 会报错，必须退回 `--device cpu`（大模型速度慢）。且其主流程面向语音转写，已知歌词对齐场景不如 `stable-ts` 直接。 |
| **`Montreal Forced Aligner` (MFA)** | [MFA Docs](https://montreal-forced-aligner.readthedocs.io/)（活跃） | 开源（基于 Kaldi 生态） | 提供官方预训练日语声学模型与发音词典 `japanese_mfa`；支持 `--language japanese` 无空格分词，可做音素（Phone）与词级高精度对齐。音频需预先转为 **16-bit 单声道 16 kHz WAV**。 | v3.0+ 可通过 Miniforge / `conda-forge` 原生安装于 ARM64 macOS。**坑点**：声学模型面向朗读语音训练，歌唱中的长音与颤音易导致对齐失败，需调大 `--beam`（如 100）与 `--retry_beam`（如 300）；遇到歌词当て字或外来语需自定义 `.dict` 映射。 |
| **`ctc-forced-aligner` / `torchaudio MMS_FA`** | [MahmoudAshraf97/ctc-forced-aligner](https://github.com/MahmoudAshraf97/ctc-forced-aligner)<br>[TorchAudio MMS_FA Tutorial](https://pytorch.org/audio/stable/tutorials/forced_alignment_for_multilingual_data_tutorial.html) | 代码 **BSD-2-Clause**；**`MMS_FA` 权重为 CC-BY-NC-4.0（禁止商用！）** | 依托 Meta `MMS_FA`（覆盖 1,130 种语言）与 Viterbi CTC 对齐，对日语等非拉丁文字需先经 **`uroman`** 罗马字化（或自行转写）及分词预处理。 | 纯 PyTorch 管线，可在 macOS 运行。**重大坑点**：默认 `MMS_FA` 权重为 **CC-BY-NC-4.0** 非商用许可；若未来产品商业化，必须替换为宽松许可的日语 Wav2Vec2 声学模型。 |
| **`SOFA`（Singing-Oriented Forced Aligner）** | [qiuqiao/SOFA](https://github.com/qiuqiao/SOFA)（社区活跃） | 框架开源；**注意社区模型许可** | **专为歌唱人声设计**的强制对齐框架，推理速度快、音素边界贴合度优于朗读模型。社区 Discussion 中已发布日语歌唱预训练模型（使用 Japanese Romaji 词典）。 | 适合高质量歌唱音素/拍点（mora）精修探索。**重大坑点**：社区分享的日语预训练模型卡片中明确标注**「商业用途：未经批准（Commercial Use: Not Approved）」**，且需先将歌词转为规范罗马音字典输入。 |
| **`aeneas`** | [readbeyond/aeneas](https://github.com/readbeyond/aeneas)（**长期失修**） | AGPL-3.0 | 传统 TTS 合成 + DTW 同步法，仅适合朗读段级对齐，无法胜任日语歌唱逐字对齐。 | **严重坑点**：依赖已在 Python 3.12 移除的 `distutils` / `numpy.distutils` 与旧版 `numpy<2` 及 C 扩展（`cew`）/`espeak` 编译；在现代 Apple Silicon macOS 上安装极易失败。**不推荐采用**。 |

### 1.3 带伴奏原曲 vs 先人声分离后再对齐

- **学术与工程共识**：Demirel et al.（[arXiv:2102.09202](https://arxiv.org/abs/2102.09202)）等低资源多音轨歌词对齐研究对比了 `Demucs` 等前端人声分离与直接输入混合音轨的表现；ISMIR 相关评估也指出，**分离质量直接决定下游对齐鲁棒性**。然而，分离模型引入的相位抵消、乐器泄漏与音乐噪声（artifacts）会损伤辅音可懂度，因此**极度干净的干声 > 高 SDR 分离人声 > 原曲混音（伴奏密集时易漂移）**。
- **最佳实践（针对日语歌词）**：
  1. 先用高质量分离模型提取人声干轨（如 `BS-RoFormer` / `MelBand RoFormer` 或 `htdemucs_ft`）；
  2. 送入对齐器的文本必须用**实际唱出的读音/假名规范化版本**（例如修正当て字、展开重复副歌行、剔除不唱的舞台说明/括号注记），否则再强的对齐器也会卡死；
  3. 用 `stable-ts` 生成初版词/字级时间戳后，对高难度副歌、长音拖腔或间奏进唱处做抽检与微调，或辅以 `MFA`/`SOFA`（仅限非商用评估）二次核验。

---

## 2. 本地开源人声/伴奏分离工具与 Web 体积优化

### 2.1 主流分离工具对比（Apple Silicon macOS）

| 工具 / 模型 | 一手来源与维护状态 | 许可协议 | 分离质量（SDR 参考） | macOS Apple Silicon 运行与耗时量级（4 分钟曲目） |
| :--- | :--- | :--- | :--- | :--- |
| **`Demucs` v4（`htdemucs` / `htdemucs_ft`）** | [facebookresearch/demucs](https://github.com/facebookresearch/demucs)<br>**已于 2025-01-01 归档只读** | **MIT** | MUSDB HQ 测试集平均 SDR：`htdemucs` **9.00 dB**，`htdemucs_ft` **9.20 dB**；支持 4 轨（人声/鼓/贝斯/其他）或 6 轨。 | PyTorch `-d mps` 可用，但因 STFT 等复数张量运算仍会回退至 CPU，速度慢于原生后端（纯 CPU 更慢）。若改用社区原生 **MLX 移植版**（`demucs-mlx`），在 M4 Max 上实测可达约 **33–34× 实时**（3 分钟曲目约 5–6 秒，7 分钟约 12 秒）；CoreML/C++ 方案在端侧也能 1 分钟内处理完 4 分钟曲目。 |
| **`python-audio-separator`（UVR 生态）** | [nomadkaraoke/python-audio-separator](https://github.com/nomadkaraoke/python-audio-separator)（活跃） | 包装代码 **MIT**（下载的各预训练权重遵循原作者条款） | 统一封装 **BS-RoFormer**、**MelBand RoFormer**、**MDX-Net/MDXC**、VR Arch 与 Demucs。RoFormer 系列人声 SDR 普遍达 **9.8–11+ dB**，伴奏泄漏显著低于 `htdemucs`，是当前本地开源 SOTA。 | 官方支持 Apple Silicon（macOS Sonoma+，M1+）：`pip install "audio-separator[cpu]"`；PyTorch 模型走 **MPS**（已针对 MelBand/BS-RoFormer 校验 `float16` 加速，并将旋转角/归一化/STFT/ISTFT 保留在 `float32` 防溢出），ONNX 模型自动走 **CoreML**。**坑点**：RoFormer 计算与统一内存占用远高于 Demucs，未优化或大模型易变慢甚至 OOM，需合理控制分块大小。 |

### 2.2 静态 Web 分发的音频压缩体积与兼容性权衡

按一首 **4 分钟（240 秒）** 歌曲计算单轨体积（公式：$\text{MiB} = \frac{\text{kbps} \times 240}{8 \times 1024}$）：

| 编码与码率 | 4 分钟单轨体积 | 双轨合计（原声或纯人声 + 伴奏） | 音质定位与浏览器兼容注意点 |
| :--- | :--- | :--- | :--- |
| **Opus 64 kbps** | **~1.88 MiB** | ~3.75 MiB | 接近 FM 级可用，适合极端省流量或弱网加载。 |
| **Opus 96 kbps** | **~2.81 MiB** | ~5.63 MiB | **音乐推荐甜点**，多数听者可感透明。 |
| **Opus 128 kbps** | **~3.75 MiB** | ~7.50 MiB | 立体声音乐完全透明。 |
| **AAC-LC 96–128 kbps（`.m4a`）** | ~2.81–3.75 MiB | ~5.63–7.50 MiB | 体积接近同码率 Opus，**全平台（含旧版 iOS Safari 与微信/国内浏览器）兼容性最佳**。 |
| **MP3 128–192 kbps** | ~3.75–5.63 MiB | ~7.50–11.25 MiB | 压缩效率略逊，但解码零兼容风险。 |

- **Safari Ogg Opus 关键兼容性事实**：据 [WebKit Features in Safari 18.4](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/) 及 [Can I use: Opus](https://caniuse.com/opus)，Apple 直至 **Safari 18.4（2025 年 3 月，macOS Sequoia 15.4 / iOS 18.4）** 才在 HTML5 `<audio>` 中正式支持 **Ogg 容器的 Opus / Vorbis**；更早版本的 iOS/Safari 无法直接播放 `.ogg` / `.opus`（MP4 封装 Opus 支持亦不完整）。
- **MVP 分发建议**：若希望最大化兼容中国大陆手机浏览器与旧版 iOS，优先使用 **AAC-LC `.m4a`（96–128 kbps）** 或提供 **Opus 96 kbps + AAC/MP3 回退**；如音频按「伴奏 + 纯人声」双轨下发并通过前端混音实现原唱/伴奏切换，单首 4 分钟曲目总音频体积约 **5.6–7.5 MiB**，需严格核对静态托管 CDN 流量与首次加载策略。

---

## 3. 日语形态学分词、原型还原与读音标注

### 3.1 开源工具对比

| 工具 | 一手来源与维护状态 | 许可协议 | 能力与词典体积 | macOS / 适用阶段评估 |
| :--- | :--- | :--- | :--- | :--- |
| **`SudachiPy`** | [WorksApplications/SudachiPy](https://github.com/WorksApplications/SudachiPy)（活跃） | **Apache-2.0** | 提供 **A（最短语素）/ B（中等词组）/ C（最长/专名，默认）** 三档切分模式；配套 `small`（UniDic 基础）、`core`（默认日常词）、`full`（含大量专名/网络新词）三档词典。输出词性、原型、标准化拼写与片假名读音。 | Apple Silicon 易装，性能与可控性极佳。**离线预处理首选**：同一句可分别跑 Mode A/B 拆给零基础学习者、跑 Mode C 识别复合词/专名。 |
| **`fugashi` + `unidic-lite` / `unidic`** | [polm/fugashi](https://github.com/polm/fugashi)（活跃）<br>[unidic-lite (PyPI)](https://pypi.org/project/unidic-lite/) | `fugashi` **MIT**；内嵌 MeCab **BSD**；UniDic **BSD**（亦可选 GPL/LGPL） | 极速 Cython 封装，提供预编译 macOS ARM64 wheel（**无需手动编译 MeCab**）。`unidic-lite`（UniDic 2.1.2，2013 版）约 **250 MB** 零额外下载；完整版 `unidic`（3.1.0）需额外下载约 **526 MB zip / 770 MB 解压**。 | 离线预处理强力备选；UniDic 词性体系与学术原型还原非常规范，适合与 `SudachiPy` 交叉核对。 |
| **`kuromoji.js`** | [takuyaa/kuromoji.js](https://github.com/takuyaa/kuromoji.js)（**上游多年未更新**，停留在 v0.1.2 附近） | **Apache-2.0** | 基于 IPADIC 的纯 JS 分词器；社区已有修复旧构建链（Gulp/Node）的 fork。 | **坑点**：词典解压后约 **100.3 MB**，gzip 传输仍约 **17.8 MB**（多个 `.dat.gz`），**远超纯静态 Web 首屏预算**；离线又不如 `SudachiPy`/`fugashi` 新且强，不推荐作为核心方案。 |
| **`pykakasi`** | [miurahr/pykakasi](https://github.com/miurahr/pykakasi)（活跃） | **GPL-3.0-or-later** | 仅做假名/罗马音规则与词典转写（含简易 *wakati*），**无完整词性与原型还原**。 | **许可与精度双重坑点**：GPL-3.0 具有传染性（仅作独立离线 CLI 辅助较安全）；遇到语境多音字、人名/地名（`nanori`）或混合无空格句式时误读率较高。 |

### 3.2 歌词特有语言现象的固有局限

纯规则/词典形态学工具在处理真实日语歌词时存在四大结构性盲区：

1. **当て字（特殊注音 / 诗意借字）**：如写作 `運命` 唱作 `さだめ`、写作 `本気` 唱作 `マジ`、写作 `未来` 唱作 `あした`、写作 `宇宙` 唱作 `そら`。任何词典分词器都会输出常规音读/训读，**不仅注音错给学习者，还会直接拖垮强制对齐**。
2. **促音 / 长音拉长与情绪化拼写**：如 `あああー`、`待ってぇ`、`だっ`、`ずっとぉ`，会导致词典查表失配或把词尾误切为未知词（UNK）。
3. **口语缩约与歌唱省音**：如 `〜てしまう → 〜ちゃう`、`〜ておく → 〜とく`、`〜ている → 〜てる`、`じゃない → じゃん`、`わからない → わかんない`。分词器常无法把缩约形稳定还原为 N5–N4 学习者能理解的原型语法结构。
4. **跨行断句、倒装与省略**：歌词按乐句/拍号换行，常把一个完整的动词修饰语或助词短语腰斩到两行，破坏词典统计模型的上下文窗口。

### 3.3 「工具初处理 + Agent 精修」合理边界

| 环节 | 交给本地开源工具（确定性初处理） | 交给 Coding Agent（离线语境精修） |
| :--- | :--- | :--- |
| 分词与结构 | `SudachiPy`（A/B/C 模式）或 `fugashi` 生成候选 token、词性、原型、默认读音；输出规范 JSON 骨架。 | 合并对学习者更有意义的固定搭配/语法块（如 `〜てしまう`），修复跨行截断与口语缩约归组。 |
| 注音与罗马音 | 生成常规汉字假名注音与罗马音初稿。 | 对照整首歌词语境与实际演唱人声，修正 **当て字**、多音字、促音/长音拉长，并将**真实唱音回灌给 `stable-ts` 对齐**。 |
| 教学释义与校对 | 用离线 `JMdict` / 词典索引做原型存在性、词性标签与常用度校验。 | 面向中文母语零基础（N5–N4）撰写简洁贴合语境的中文释义、歌词直译 vs 意译与语法提示。 |

---

## 4. 开源免费日语词典数据源与许可评估

| 数据源 | 一手来源 | 许可协议与署名要求 | 结构 / 中文覆盖评估 |
| :--- | :--- | :--- | :--- |
| **`JMdict` / `EDICT`** | [EDRDG JMdict Wiki](https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project)<br>[EDRDG Licence](https://www.edrdg.org/edrdg/licence.html) | **CC BY-SA 4.0**（版权归 James William Breen 及 EDRDG；部分非英语子译文另有独立署名说明） | 日语词典开放生态事实标准，权威覆盖汉字写法、假名读音、词性、常用标记、交叉引用与英文释义。**关键限制：标准 JMdict 官方多语言释义（`eng`/`dut`/`fre`/`ger`/`hun`/`rus`/`slv`/`spa`/`swe`）不含中文（Chinese）！** |
| **`scriptin/jmdict-simplified`** | [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) | 数据 **CC BY-SA 4.0**；辅助 npm 包（`types`/`loader`）为 **MIT** | 将 JMdict XML 清洗为自包含 JSON：`version`、`jmdict-date`、`tags` 及规整化 `words[]`（含 `id` / `ent_seq`、`kanji[]`、`kana[]` 及 `appliesToKanji`、`sense[]` 的 `partOfSpeech`/`gloss`/`xref`/`antonym`/`field`/`misc`）。**极适合离线脚本校验词性、原型 ID 与假名适用范围**。 |
| **`Kaikki.org` / `Wiktextract`** | [kaikki.org](https://kaikki.org/) | 提取工具 **MIT**；提取数据遵循 Wiktionary 的 **CC BY-SA**（及兼容时的 GFDL） | 提供中文维基词典（`zhwiktionary`）的机器可读 JSONL（`zh-extract.jsonl.gz`），其中筛选 `"lang_code": "ja"` 可获得带中文释义的日语词条。缺点是词条粒度与一致性不如精编商业词典，需清洗去重。 |
| **社区 JMdict 中文化数据集** | [zzhuxiaojun-glitch/jmdict-cn](https://github.com/zzhuxiaojun-glitch/jmdict-cn)<br>[greyindex/jitendex-yomitan-zh](https://github.com/greyindex/jitendex-yomitan-zh) | 继承上游 **CC BY-SA 4.0** | 基于 `jmdict-simplified` / Jitendex（约 21 万词条）结合 AI 翻译/校订及 Tatoeba 例句构建的开源简体中文释义库（提供 JSON/Yomitan 格式）。适合作为 Agent 的**离线中文候选释义参考**，但 AI 生成释义在罕见词与语境微差上仍需人工/Agent 复核。 |

### 许可合规建议（CC BY-SA 4.0）

- 若 Song Spark 仅在离线阶段把 `jmdict-simplified` / `Kaikki.org` 用作**内部校验工具**（核对词性、原型与读音），并由 Agent 原创编写学习包内的中文教学释义，合规摩擦最低。
- 若直接随「歌曲学习包（Song Pack）」或静态前端**分发来自 JMdict / Wiktionary / `jmdict-cn` 的词条释义或衍生词库文件**，则必须：
  1. **保留署名（BY）**：在应用内致谢/文档中明确署名 EDRDG / JMdict（或 Wiktionary & Kaikki.org）及对应仓库来源与许可链接；
  2. **相同方式共享（SA）**：受 ShareAlike 约束的衍生词库数据须继续以 **CC BY-SA 4.0** 协议开放。

---

## 5. 推荐的 MVP 离线「歌曲学习包」最小工具链

```text
原始合法音轨 + 原始歌词文本（或 LRCLIB 草稿）
        │
        ├─► [1] 人声/伴奏分离：python-audio-separator (BS-RoFormer/MelBand RoFormer) 或 htdemucs (MLX/MPS)
        │         └─► 导出压缩静态音频：AAC-LC .m4a 96–128 kbps（兜底全平台）或 Opus 96 kbps + .m4a
        │
        ├─► [2] 形态学初处理：SudachiPy (Mode A/B/C) + fugashi/UniDic 校验原型/词性
        │         └─► 离线词典校对：jmdict-simplified (CC BY-SA 4.0) + jmdict-cn/Kaikki 候选中文参考
        │
        ├─► [3] Agent 语境精修：修正当て字、促音/长音、口语缩约、跨行断句，撰写中文释义与 N5–N4 讲解
        │         └─► 导出两份文本：展示用歌词（汉字+假名） + 对齐用规范化唱音文本（修正当て字后）
        │
        └─► [4] 强制对齐：stable-ts (.align(), float32/MLX) 对「分离人声干轨 + 规范化唱音文本」对齐
                  └─► 人工/Agent 抽检副歌与长音边界，输出最终 Song Pack JSON
```
