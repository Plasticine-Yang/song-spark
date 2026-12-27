# 确定歌曲学习包（Song Pack）数据契约与离线精加工流程

Type: grilling
Status: resolved
Blocked by: 02, 04, 05

## Question

结合 [调研零付费 API 的离线日语歌曲拆解、时间轴对齐与人声分离开源工具链](./02-offline-song-pack-toolchain-research.md)、[确定 MVP 曲源播放、版权合规与人声伴奏能力方案](./04-audio-source-and-playback-strategy.md) 与 [设计核心单曲学习闭环、歌词语言拆解层级与跟唱脚手架](./05-core-learning-loop-and-pedagogy.md) 的结论，确定**歌曲学习包**的数据契约与离线生产方式：

1. **多语言可扩展 Schema**：明确语言无关核心结构（元信息、音频引用、乐段/乐句、时间轴、通用释义/表达标注）与日语扩展层（汉字-假名对齐、罗马音、形态变化）的边界。
2. **离线半自动生产流水线**：明确「本地免费开源工具自动处理 + 本 Agent 精修 + 人工终审」的分工流程，处理歌词当て字、语境翻译、时间轴微调与单曲制作耗时预算。
3. **静态分发与媒体同步契约**：定义学习包与专用 GitHub Release 音频双轨资产的命名、版本号、构建期同步清单（manifest）及校验规则（学习者自导入已划入 Out of scope）。

## Answer

结合 [02-offline-song-pack-toolchain-research.md](../research/02-offline-song-pack-toolchain-research.md) 与原型验证经验，**歌曲学习包（Song Pack）**的数据契约与离线精加工流水线确定如下（关键取舍见 [0002-agent-authored-song-pack-and-line-level-sync.md](../../../docs/adr/0002-agent-authored-song-pack-and-line-level-sync.md)）：

1. **多语言可扩展 Schema（`schemaVersion: 1`）与时间轴粒度**：
   - **语言无关核心层**：`schemaVersion`、`id`、`targetLang`、曲目元信息（歌名/歌手/难度/时长）、`media` 媒体包校验信息、`segments[]`（乐段列表，含 `recommended` 首学推荐标记与起止时间）、`lines[]`（乐句起止时间 `startSec`/`endSec`、自然意译 `naturalZh`、结构直译 `literalZh`、歌词特殊标注 `lyricNotes[]`）、`expressions[]`（可迁移表达与口语例句/参考音路径）及 `recallItems[]`（离线预生成的 Choice/Flip 提取题）。
   - **语言扩展层（`tokens[]`）**：每句词元承载目标语言专属注音与形态信息（日语为 `surface`、`reading` 假名、`romaji`、`lemma` 原型、`pos`、`conjugation` 及当て字标注），未来扩展英语/韩语无需改动核心框架。
   - **时间轴验收粒度**：MVP 以**精准逐句时间轴（Line-level `startSec`/`endSec`）**为强制验收标准；`token` 仅预留可选 `startSec`/`endSec` 字段供未来升级逐词卡拉 OK 扫字，避免陷入歌唱拖腔手动逐字调轴泥潭。

2. **零付费离线精加工流水线分工（本地音频工具 + Agent 语言精修）**：
   - **本地隔离环境（`uv` 虚拟环境 + 系统内置工具）负责音频重活**：
     1. `python-audio-separator`（`BS-RoFormer` / `htdemucs`）分离严格对齐的**人声轨**与**伴奏轨**，`ffmpeg` 编码为 AAC-LC `.m4a`（96–128 kbps）；
     2. `stable-ts`（`float32`/MLX）对「分离人声轨 + 修正过当て字的唱音文本」做逐句强制对齐（可选参考 LRCLIB LRC 草稿）；
     3. macOS 原生 `say -v Kyoko` + `ffmpeg` 批量生成每乐段 2–4 条**可迁移表达**的日常例句口语参考音（`.m4a`，~30 KB/条）。
   - **本 Agent 直接负责语言教学精修**：分词、振り仮名、罗马音、当て字/省略助词标记、直译/意译、可迁移表达与轻提取题均由 Agent 一次精修产出；MVP 暂不安装 `SudachiPy` 与 500 MB 离线词典（既极简免维护，也彻底规避引入 CC BY-SA 4.0 词典数据的传染合规负担），最终由维护者试听抽检入库。

3. **仓库与专用 GitHub Release 的媒体同步契约**：
   - **源码仓库**：仅存纯文本 `content/songs/index.json`（曲库目录索引）与 `content/songs/<song-id>/pack.json`（学习包正文 + 关联媒体包的 `archiveFile` 与 `sha256` 校验和）。
   - **专用 GitHub Release（`song-media`）**：按「一首歌一个归档包 `<song-id>.tar.gz`」托管（内含 `vocal.m4a`、`inst.m4a` 与 `tts/*.m4a`，约 6–8 MB/首）。
   - **构建期同源同步与强校验**：本地开发与 GitHub Actions 发布 GitHub Pages 时执行同步脚本，拉取归档包、校验 `sha256` 并解压进同源静态输出目录；若缺失媒体包、校验失败或 `schemaVersion` 不兼容，构建阶段直接失败拦截。
