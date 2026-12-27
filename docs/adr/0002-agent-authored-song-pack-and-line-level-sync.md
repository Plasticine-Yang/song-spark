# 离线学习包采用 Agent 直接精修语言内容 + 逐句级强制对齐 + 单曲归档包同步

在零付费运行期 API、少量精选预置曲库且已选定「闯关微课卡片流（方案 C）」的背景下，我们决定离线管线仅用本地免费工具处理音频（`python-audio-separator` 分离双轨、`stable-ts` 做逐句时间轴对齐、`say -v Kyoko` 生成精选表达口语参考音），语言拆解、注音、当て字修正与中文教学释义直接由 Coding Agent 精修产出，同时按「一首歌一个 `<song-id>.tar.gz` 归档包 + `sha256` 校验」在专用 GitHub Release 与仓库纯文本 `pack.json` 之间同步。

## Considered Options

- **本地集成 `SudachiPy` + `jmdict-simplified` / `jmdict-cn` 词典自动标注**：暂不纳入 MVP。歌词高频出现当て字、口语缩约与跨行倒装，规则分词仍需 Agent 全量复核；同时直接分发 JMdict / Wiktionary 衍生词条会触发 CC BY-SA 4.0 署名与相同方式共享义务，而 Agent 原创教学释义既质量更高又免除 500 MB 本地词典与许可负担。
- **要求 MVP 强制产出逐词/逐字级卡拉 OK 时间轴**：放弃（仅在 Schema 词元上预留可选字段）。歌声中的长音拖腔与转音会导致自动词级对齐明显漂移、大幅拉高人工精调耗时，且方案 C 以单句居中拆解与整句高亮跟唱为主，逐句时间轴已足够精准。
- **在 GitHub Release 中将每首歌拆成十余个零碎音频文件平铺上传**：放弃。改为每首歌一个 `<song-id>.tar.gz` 归档包，减少 Release 资产杂乱并让单次 `sha256` 校验覆盖整首歌的全部双轨与口语音频。

## Consequences

- 新增一首歌的门槛极低（仅需本地 `uv` 音频环境 + 与 Agent 协作精修），但未来若扩展至数十上百首歌批量流水线，可再按需补入 `SudachiPy` 做自动化预检脚本。
- 若未来升级逐字扫字卡拉 OK，仅需回填词元可选时间戳字段，不破坏 `schemaVersion: 1` 的核心结构。
