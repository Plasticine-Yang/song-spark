# 用 GitHub Release 构建期同源打包双轨音频 + Signalsmith Stretch WASM 驱动播放

在纯静态 GitHub Pages 部署、零付费后端且需精准变速不变调与无缝原声/伴奏切换的约束下，我们决定将离线分离的对齐双轨音频（人声轨 + 伴奏轨，AAC-LC `.m4a`）托管在专用 GitHub Release，由 CI/本地构建脚本同步打入 GitHub Pages 静态产物，并在前端使用单 `AudioContext` 混音总线后接单一 `Signalsmith Stretch`（MIT / WASM + `AudioWorklet`）节点驱动播放。这样既避免了大音频文件污染 Git 源码历史，又保证运行期 100% 同源可用与采样级双轨零漂移切换。

## Considered Options

- **国内平台外链 iframe（B站 / 网易云 / QQ 音乐）**：放弃。三家均无公开可控的点播 JS API，无法程序化变速、读取毫秒级进度或 A-B 循环，且商业日文歌普遍拦截外链播放。
- **前端运行期直接 `fetch()` GitHub Release 下载链接**：放弃。实测 `github.com/.../releases/download/...`（302）及其跳转目标 `release-assets.githubusercontent.com`（200）均不返回 `Access-Control-Allow-Origin` 响应头，会被浏览器 CORS 拦截导致无法送入 Web Audio `decodeAudioData()`。
- **两个 `<audio>` 标签双轨同步或单轨端侧 `L-R` 中置消人声**：放弃。双 `<audio>` 在变速与 seek 时必然时钟漂移；端侧 `L-R` 相减无法消除立体声混响与和声且会损毁底鼓和贝斯，无法达到跟唱伴奏水准。

## Consequences

- GitHub Pages 站点总构建产物需控制在平台软上限（约 1 GB）以内，限制单站点可内置的高码率曲目数量，每首歌双轨宜压缩至 ~6–8 MB（AAC-LC 96–128 kbps）。
- 前端切歌时必须主动释放旧 `AudioBuffer`（4 分钟双轨 32-bit Float PCM 约占 170–185 MB 内存），防止 iOS Safari 内存超限重载。
- 公开托管音频与歌词的版权/DMCA 合规风险需由项目维护者在选曲与发布时自行把控。
