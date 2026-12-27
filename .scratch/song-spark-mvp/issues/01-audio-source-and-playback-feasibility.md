# 调研中国大陆直连场景下的日音播放、版权合规与人声伴奏切换可行性

Type: research
Status: resolved
Blocked by: none

## Question

在「纯静态 Web 前端 + 零付费后端/API + 中国大陆常规网络直连 + 公开独立 MVP」的前提下，支持日语歌曲播放、变速不变调、精准 A-B 区间循环、毫秒级时间轴同步，以及「人声/伴奏切换」的可行路径有哪些？请基于一手官方文档、规范或条款，调研并对比以下方案的技术控制能力边界与版权合规风险：

1. **国内主流平台外链/嵌入播放器**（如 Bilibili iframe/player、网易云音乐外链播放器、QQ 音乐等）：公开的嵌入/JS API 是否支持程序化控制倍速、读取毫秒级播放进度、精准 seek 与 A-B 循环？是否有防盗链、VIP/版权曲目限制或商用/产品集成条款限制？
2. **「歌曲学习包与音频分离」模式**（站点只分发纯文本/时间轴/教学拆解，用户自行拖入本地音频文件并通过 Web Audio API 播放）：在浏览器端的技术可行性、用户体验代价，以及仅分发歌词文本/译文/拆解在著作权层面的风险边界（参考日本 JASRAC/NexTone 与中国著作权法对歌词文本的基本边界）。
3. **可合法直接静态托管的日文人声曲目来源**（如 CC 协议日文歌、Piapro/VOCALOID 允许非商用/CC 分发授权曲、独立音乐人翻唱或免版税素材）：获取难度、选曲代表性与授权条款要求。
4. **浏览器端 Web Audio API 能力上限**：纯前端能否实现高质量变速不变调（`preservesPitch` / Web Audio / 开源库）、双音轨同步播放以实现无缝「原声/伴奏」切换，以及单轨立体声端侧简易消人声（中置抵消）的实际效果与局限；另附浏览器 `MediaRecorder` / Web Audio 实现「本地自查录音并对比原曲回放」的兼容性与耳机/回声消除注意点。

## Answer

完整一手来源调研报告见 [01-audio-source-and-playback-feasibility.md](../research/01-audio-source-and-playback-feasibility.md)。关键事实与约束如下：

1. **国内三大平台外链 iframe 均不可作主播放器**：Bilibili、网易云音乐与 QQ 音乐的外链嵌入均受同源策略隔离且无公开可控的点播 JS/postMessage API，无法做程序化变速、毫秒级进度读取、精准 seek 或 A-B 循环；商业日文歌还普遍拦截外链播放。最多可作「去原平台听歌」外部参考链接。
2. **「只发歌词/译文、不发音频」仍属版权红线**：中日均为《伯尔尼公约》缔约国（JASRAC 与 MCSC 相互管理），公开静态站点分发商业日文歌完整歌词或中文译文在中日著作权法下均属高风险侵权；且 **JASRAC 不代管翻译/訳詞许可**。
3. **「免费 BGM」与 Piapro 许可不等同可托管再分发**：魔王魂、MusMus 禁再分发；DOVA-SYNDROME 已于 2026-09-15 更名为 OpenTracks 且限制「以音乐为主体供听歌」；Piapro 的 PCL 仅覆盖角色/声音形象而不覆盖词曲版权。低风险内置曲库须逐曲核验无 `ND` 条款的 `CC BY`/`CC BY-NC` 或作者书面授权；商业歌须走学习者自备本地音频模式。
4. **端侧变速不变调与双轨同步最优解**：HTML `<audio>.preservesPitch` 无法升降调且难做多轨精确同步，原生 `AudioBufferSourceNode` 变速必变调；推荐单 `AudioContext` 调度对齐后的双 `AudioBufferSourceNode` + `GainNode` 混音，后接单一 **Signalsmith Stretch**（MIT / WASM + `AudioWorklet`，约 40–60 ms 延迟）节点，警惕双轨 PCM 内存（约 170–185 MB/4分钟）。单轨 `L - R` 端侧消人声效果差且毁底鼓贝斯，不宜作伴奏卖点。
5. **本地自查录音的跨平台硬坑**：须动态探测 `MediaRecorder.isTypeSupported()`（Safari/iOS 18.4 前以 `audio/mp4` 为主）；WebM 缺时长元数据应优先 `decodeAudioData` 解码播放；提供「已戴耳机」模式允许关闭 AEC/NS/AGC；配 `±500 ms` 录音偏移手动微调并提示蓝牙耳机同时录音会降级为 HFP 电话音质；iOS Safari 16.4+ 需正确切换 `navigator.audioSession.type`（`playback` vs `play-and-record`）。
