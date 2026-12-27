# 确定 MVP 曲源播放、版权合规与人声伴奏能力方案

Type: grilling
Status: resolved
Blocked by: 01

## Question

基于 [调研中国大陆直连场景下的日音播放、版权合规与人声伴奏切换可行性](./01-audio-source-and-playback-feasibility.md) 的事实结论，确定 MVP 在「零付费后端 + 中国大陆直连 + 公开独立 Web 产品」前提下的音频播放与合规方案：

1. 内置精选曲库的**音频源**策略是什么（合法 CC/授权曲目静态托管、国内平台外链嵌入、音频与学习包分离由学习者提供本地音频，还是混合方案）？
2. 学习者导入自定义**歌曲学习包**时，如何关联和校验对应的**音频源**？
3. 在选定方案下，变速不变调、精准 A-B 区间循环、毫秒级逐字同步以及「人声/伴奏切换」各自做到什么程度，是否需要做功能取舍？
4. 明确**自查录音**（浏览器本地录音并与原曲对比回放）的交互前提与边界（如佩戴耳机引导、是否支持伴奏下录音）。

## Answer

结合 [01-audio-source-and-playback-feasibility.md](../research/01-audio-source-and-playback-feasibility.md) 及对 `Plasticine-Yang/skills` 发布流水线的实测核验，MVP 的曲源播放、分发与自查录音方案敲定如下（架构决策记录见 [0001-static-same-origin-dual-stem-audio.md](../../../docs/adr/0001-static-same-origin-dual-stem-audio.md)）：

1. **内置曲库音频源与分发方式（GitHub Release 托管 + 构建期同步打进 GitHub Pages）**：
   - 项目以开源项目形态维护并部署至 **GitHub Pages**，音频由作者提供并在离线预处理期完成双轨分离与编码。
   - **源码仓库不存放音频二进制文件**：采用类似 `Plasticine-Yang/skills`（`site-media` Release + `pages.yml` 构建期拉取）的机制——将预处理好的音频文件托管在专用 GitHub Release（如 `song-media`），在本地构建或 GitHub Actions 部署 Pages 时通过同步脚本拉取到静态构建产物目录中一并发布。
   - **为何必须构建期同步而非运行期直链**：实测 `github.com/.../releases/download/...`（302）及跳转目标 `release-assets.githubusercontent.com`（200）均不返回 `Access-Control-Allow-Origin` 响应头，运行期直接 `fetch()` 会被 CORS 拦截导致 Web Audio 无法解码；构建期打进 Pages 产物后成为 **100% 同源资源**，且需留意 GitHub Pages 站点总体积 ~1 GB 软上限。
   - **合规风险留档**：需知悉「开源免费、非商业化」在中日著作权法下并不自动豁免版权，公开托管商业日文歌音频或完整歌词在 GitHub 上仍存在收到权利人 DMCA 下架通知的实际风险，选曲与风险边界由项目维护者自行把控。

2. **学习者端导入自定义歌曲学习包（MVP 明确移除）**：
   - MVP **暂不支持**学习者导入自定义**歌曲学习包**，专注打磨内置预置曲库体验；该能力移入地图 `Out of scope`。

3. **播放引擎、双轨能力与功能取舍**：
   - **离线双轨结构**：每首歌在离线阶段分离并产出严格对齐的**人声轨（Vocal Stem）**与**伴奏轨（Instrumental Stem）**（确保叠加还原完整原唱），统一编码为 **AAC-LC `.m4a`（96–128 kbps）** 以兼顾全平台（含旧版 Safari）；切歌时立即释放旧 `AudioBuffer` 控制移动端内存。
   - **四档无缝监听模式**：前端以单个 `AudioContext` 同步调度双轨 `AudioBufferSourceNode` + `GainNode` 交叉淡化，提供**完整原唱 / 纯人声清唱（听清咬字）/ 微原声导唱 / 纯伴奏验收**四档切换；彻底放弃端侧单轨实时 `L-R` 消人声。
   - **变速不变调与同步循环**：在混音总线后挂载单一 `Signalsmith Stretch`（MIT / WASM + `AudioWorklet`）实现 **0.5x–1.25x** 变速不变调（常用档位如 `0.6x / 0.75x / 0.9x / 1.0x`），利用其延迟查询 API 补偿歌词毫秒级逐句/逐字高亮同步；支持单句、乐段及自定义 A-B 区间无缝循环；MVP 暂不做升降调（Key Shift）界面。

4. **本地自查录音的交互前提与边界**：
   - 支持针对**单句或单个乐段**边听（原唱 / 微原声导唱 / 纯伴奏）边通过浏览器 `MediaRecorder` 本地录制，录完立即提供**「原声 vs 我的录音」一键对比回放**（仅留存浏览器本地会话，不上传、不做自动打分）。
   - 提供**「已戴耳机（推荐，关闭回声消除/降噪/自动增益以保留假名辅音与长音）」**与**「外放模式（开启回声消除 AEC）」**切换。
   - 运行时动态探测 `MediaRecorder.isTypeSupported()`，回放统一 `decodeAudioData` 解码入内存以绕开 Chrome WebM 缺失时长元数据导致无法拖动的问题；提供**录音偏移微调（±500 ms，本地记住设备偏好）**、Safari/iOS 16.4+ `navigator.audioSession` 通道切换（`playback` / `play-and-record`），以及蓝牙耳机同时录音触发 HFP 电话音质时的友好提示（建议配合设备内置麦克风）。
