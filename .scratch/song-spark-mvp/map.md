# Song Spark MVP — Wayfinder Map

Labels: `wayfinder:map`

## Destination

产出一部可直接拆解进入 MVP 开发的完整规格书（涵盖核心领域模型、单曲学习闭环、关键交互原型与核心技术/内容可行性结论，不含正式工程编码），面向「中文母语者通过自己喜欢的日语歌学日语」的独立 Web 应用（桌面端优先，兼容手机浏览器；模型保持多语言可扩展），核心定位为以语言学习为目标、以学唱为抓手与验收方式。

## Notes

- **领域与用户**：中文母语、零基础至初级（N5–N4）学习者；靠假名注音与罗马音起步，不内置独立五十音课；语言学习为主、学唱为抓手，不做专业声乐/音准训练。
- **内容与运行前提**：开源项目 + GitHub Pages 纯静态部署，MVP 聚焦预置精选曲库（暂不做学习者自导入）；音频二进制不入源码仓库，托管于专用 GitHub Release 并在构建/CI 期同步打进同源静态产物；运行期**零付费 AI/语音 API 与零付费云后端依赖**（浏览器本地存储）；离线预处理期借助本 Agent 与本地免费开源工具精加工歌曲。
- **开口练习边界**：彻底不做自动发音评测（含云端与端侧），100% 聚焦高质量播放辅助跟唱（变速、区间循环、逐字同步、人声/伴奏切换）与浏览器本地自查录音回放。
- **网络环境**：不依赖 YouTube/Spotify 等需翻墙的第三方流媒体嵌入；部署于 GitHub Pages（留意国内部分网络环境下偶发访问偏慢，后续可按需绑定自定义域名/免费 CDN）。
- **单曲与留存边界**：MVP 聚焦极致单曲闭环 + 轻量词句收藏/导出，跨曲复习引擎仅在模型层留扩展位。
- **会话必读文档与技能**：处理工单前阅读 `GLOSSARY.md`、`docs/agents/domain.md`、`docs/agents/issue-tracker.md`；`grilling` 工单同时遵循 `grilling` 与 `domain-modeling` 技能；`research` 工单遵循 `research` 技能；`prototype` 工单遵循 `prototype` 技能。
- **调研笔记路径约定**：本仓库无远端 Git 仓库且使用本地 Markdown 追踪器，AFK 调研报告直接保存于 `.scratch/song-spark-mvp/research/<slug>.md` 并由对应工单链接引用。

## Decisions so far

<!-- the index: one line per closed ticket, enough to judge relevance, then zoom the link for the detail the ticket holds -->

- [调研中国大陆直连场景下的日音播放、版权合规与人声伴奏切换可行性](./issues/01-audio-source-and-playback-feasibility.md): 国内平台外链 iframe 不可控不可作主播放器，商业歌完整歌词/译文公开静态托管亦属高版权风险（JASRAC 不代管翻译权）；内置曲库须逐曲核验无 `ND` 开放授权或书面许可，商业歌须走本地音包分离导入；播放器宜用单 `AudioContext` 双轨混音 + Signalsmith Stretch（MIT/WASM），砍掉实时 `L-R` 消人声卖点，自查录音须处理动态 MIME、WebM 时长、iOS `audioSession` 与蓝牙 HFP/手动偏移。
- [调研零付费 API 的离线日语歌曲拆解、时间轴对齐与人声分离开源工具链](./issues/02-offline-song-pack-toolchain-research.md): 确立 macOS 零付费离线最小工具链：`python-audio-separator`（RoFormer/htdemucs，替代已归档的官方 Demucs）分离 + AAC-LC `.m4a` 基线分发（规避 Safari 18.4 前不支持 Ogg Opus）+ `SudachiPy`/`fugashi` 初分词与 `jmdict-simplified` 校验 + Agent 精修当て字/缩约/中文释义 + `stable-ts` 对分离人声与唱音文本强制对齐（避开 `WhisperX`/`aeneas` 及非商用 `MMS_FA`/`SOFA` 权重）。
- [调研现有「听歌/看歌词学语言」产品模式与常见学习失效原因](./issues/03-song-language-learning-patterns-research.md): 现有日语歌学习工具空白明显；无自动打分的单曲闭环应遵循「乐段切片/副歌先行 → 去旋律慢速理解（意译+直译+义训标注）→ 无输入法负担主动提取 → 渐进撤除注音跟唱 + 原声/自录一键对比与自检清单」，化解双任务认知负荷、罗马音依赖与被动看译文的熟练错觉。
- [确定 MVP 曲源播放、版权合规与人声伴奏能力方案](./issues/04-audio-source-and-playback-strategy.md): MVP 采用 GitHub Pages 开源部署 + 专用 GitHub Release 托管双轨音频并于构建/CI 期同源打包（规避 Release 直链缺 CORS）；移除学习者端自定义学习包导入；播放器锁定离线人声/伴奏双轨（AAC-LC .m4a）+ 单 AudioContext 四档监听模式 + Signalsmith Stretch 0.5x–1.25x 变速不变调，自查录音含耳机/外放模式、内存解码回放与 ±500 ms 偏移校准。
- [设计核心单曲学习闭环、歌词语言拆解层级与跟唱脚手架](./issues/05-core-learning-loop-and-pedagogy.md): 确立「自由歌词台底座 + 乐段四步微闭环（副歌先行、零锁关）」融合形态、三档注音阶梯+点按偷看、单句按需拆解（一等公民标出当て字/省略助词）+ 每段 2–4 个可迁移表达（配极短离线口语参考音），以及无输入法负担提取（翻牌/点选）+ 自检清单/自查录音低焦虑验收。
- [搭建单曲学唱核心界面的低保真交互原型并验证体验](./issues/07-core-learning-ui-prototype.md): 经「RECIPE」三方案实测，选定方案 C（闯关微课卡片流：左侧乐段章节导航 + 右侧一步一卡聚焦画布 + 一键切整曲自由歌词台）为 MVP 界面骨架；正式规格将补齐单句卡内注音切换、全部表达浏览与贯穿各步的轻量播放控制条。
- [确定歌曲学习包（Song Pack）数据契约与离线精加工流程](./issues/06-song-pack-schema-and-authoring-pipeline.md): 确立 schemaVersion: 1 通用核心 + 语言扩展词元分层，MVP 强制逐句时间轴（逐词预留）；离线采用本地 uv 音频工具（python-audio-separator + stable-ts + say Kyoko）配合 Agent 直接精修语言内容（暂不引入本地词典以避开 CC BY-SA 负担）；每首歌打包为单个 <song-id>.tar.gz 托管于 song-media Release 并以 sha256 校验同步进 GitHub Pages 同源产物。
- [收口轻量词句收藏导出、首批选曲范围与前端工程技术选型](./issues/08-mvp-collection-catalog-and-tech-spec.md): 收藏覆盖可迁移表达与单句，状态存 localStorage（录音仅留内存），纯前端导出 Markdown 与 Anki TSV；首批以山下達郎「RECIPE」1 首打穿全链路上线（首页原生支持多曲库）；工程采用 Vite + React + TypeScript + Tailwind + Zustand + signalsmith-stretch + Vitest + pnpm + GitHub Actions。
- [汇编最终可开工的 MVP 规格书（spec.md）](./issues/09-compile-mvp-spec.md): 已汇总全地图决策、领域模型、ADR 与方案 C 原型沉淀生成最终可开工规格书 [spec.md](./spec.md)，抵达 Destination。

## Not yet specified

<!-- 全部待明确迷雾已清晰化并毕业为最终收口工单；此节现已清空。 -->

## Out of scope

- **正式工程编码、部署运维与上线**：本地图终点是可直接进入 MVP 开发的规格书，不涵盖正式代码实现。
- **自动发音评测与声乐/KTV 音准训练**：不做云端或端侧自动语音纠音、发音打分、五线谱、音高曲线与气息唱功训练。
- **运行期付费 API 与付费云后端**：不依赖任何付费在线 LLM/ASR/分离接口，也不建付费后端、云端账号系统与多端同步。
- **跨歌曲完整间隔复习引擎（SRS）与智能推歌**：不做完整 Anki/多邻国式复习调度、水平定级测评与下一曲推荐（仅在数据模型预留扩展位）。
- **独立五十音零基础入门课程**：不另建系统假名字母教学模块，零基础直接从喜欢的歌配合注音脚手架起步。
- **商业化变现、社交社区与增长体系**：不做会员付费、评论区、排行榜与社交裂变。
- **原生移动端 App 与桌面客户端**：MVP 仅面向 Web（桌面端优先，兼容移动浏览器），不做原生打包与商店发布。
- **非日语语种的专属教学规则落地**：模型保持多语言抽象，MVP 仅落地日语，不展开其他语种专属拆解规则。
- **学习者端导入自定义歌曲学习包（BYOS 导入工作流与校验）**：MVP 仅支持作者与 Agent 离线预处理内置曲库，暂不做学习者自导入界面与音频匹配校验。
- **升降调（Key Shift）与端侧单轨实时消人声（L-R）**：MVP 专注变速不变调与离线双轨切换，暂不提供升降调界面，彻底放弃失真严重的端侧 L-R 消人声。
