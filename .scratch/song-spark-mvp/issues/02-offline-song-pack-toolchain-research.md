# 调研零付费 API 的离线日语歌曲拆解、时间轴对齐与人声分离开源工具链

Type: research
Status: resolved
Blocked by: none

## Question

在离线/预处理期（macOS 本地环境 + 本 Coding Agent，零付费外部 API）将一首日语歌精加工为高质量「歌曲学习包（Song Pack）」，目前有哪些成熟、免费、开源且可本地落地的工具与公开数据源？请基于一手开源仓库与官方文档调研以下 4 个环节，给出 macOS（含 Apple Silicon）运行可行性、质量上限与主要坑点：

1. **逐句/逐字时间轴获取与强制对齐**：公开免费同步歌词数据源（如 LRCLIB、开放 LRC/ELRC 格式标准）的日语覆盖情况；以及本地开源音频-歌词对齐工具（如 `stable-ts`、`WhisperX`、`Montreal Forced Aligner`、`aeneas` 等）针对**带伴奏/已分离人声的日语歌唱音频**做逐句与逐字（Word/Character/Mora 级）时间戳对齐的精度对比与最佳实践（例如先人声分离再对齐的效果提升）。
2. **本地开源人声/伴奏分离工具**：`Demucs`（htdemucs）、`audio-separator`（UVR / MDX-Net / BS-RoFormer）等在 macOS 本地运行的安装方式、分离质量、处理一首 4 分钟歌曲的大致耗时与输出体积优化（如 Opus/MP3 压缩）。
3. **日语形态学分词、原型还原与读音标注**：`SudachiPy`、`MeCab + fugashi + UniDic`、`Kuromoji`、`pykakasi` 等开源工具的能力对比；它们在处理歌词特有的**当て字（特殊注音）、促音/长音拉长、口语缩约与跨行断句**时的局限，以及“工具初处理 + Agent 精修”的合理边界。
4. **开源免费日语词典数据源**：`JMdict` / `EDICT` / `JMDict-simplified` 或开源日中词典（如开源日中双解数据/Wiktionary 提取）的许可协议与结构，评估是否适合用于离线校验词义和词性。

## Answer

完整一手来源调研报告见 [02-offline-song-pack-toolchain-research.md](../research/02-offline-song-pack-toolchain-research.md)。关键事实与约束如下：

1. **分离工具主力转向 `python-audio-separator`**：官方 `facebookresearch/demucs` 已于 2025-01-01 归档只读（MIT）。活跃维护的 `nomadkaraoke/python-audio-separator`（MIT 包装层，支持 Apple Silicon MPS/CoreML）封装 `BS-RoFormer` / `MelBand RoFormer`（人声 SDR 可达 9.8–11+ dB）；追求极致速度可用 `demucs-mlx`。
2. **强制对齐主力推荐 `stable-ts`**：`WhisperX` 底层 CTranslate2 不支持 MPS 且缺开箱即用日语对齐模型；`aeneas` 长期失修并受困于 Python 3.12+ 与 macOS 编译。离线推荐使用 `stable-ts`（MIT）`.align()` 对「先分离的人声 + Agent 将**当て字**替换为实际唱音的文本」做强制对齐，并人工/工具抽检微调（避开 `MMS_FA` 与社区 `SOFA` 日语模型的非商用权重雷区）。
3. **静态 Web 音频体积与 Safari 兼容坑**：4 分钟单轨 Opus 96 kbps 约 2.81 MiB，但 **Safari 18.4（2025-03）前不支持 Ogg Opus**；建议以 **AAC-LC `.m4a`（96–128 kbps）** 作兼容基线或提供 Opus + `.m4a` 双格式兜底。
4. **分词/注音与词典合规边界**：离线初分词首选 `SudachiPy`（Apache-2.0）或 `fugashi` + `unidic-lite`（MIT/BSD）；`kuromoji.js` 解压词典 ~100.3 MB 不宜放 Web 运行期；`pykakasi` 为 GPL-3.0-or-later 仅宜作独立离线辅助。`JMdict` / `jmdict-simplified` 官方**不含中文**，中文释义需辅以 `Kaikki.org`（中文 Wiktionary）或社区日中词典；上述词典多带 **CC BY-SA 4.0**，若学习包直接分发衍生词条需履行署名与相同方式共享义务。
5. **推荐「工具初处理 + Agent 精修」边界**：所有形态学工具均无法可靠处理歌词**当て字**、促音/长音拉长、口语缩约与跨行断句，必须由 Agent 结合语境精修后再送入对齐与打包。
