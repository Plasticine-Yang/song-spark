# 中国大陆直连场景下的日音播放、版权合规与人声伴奏切换可行性调研

- 对应工单：[01-audio-source-and-playback-feasibility.md](../issues/01-audio-source-and-playback-feasibility.md)
- 调研日期：2026-12-27
- 前提约束：纯静态 Web 前端 + 零付费后端/API + 中国大陆常规网络直连 + 公开独立 MVP（无自动发音评测）

---

## 核心结论速览

| 评估维度 | 国内平台外链 iframe（B站/网易云/QQ） | 音包分离（用户拖入本地音频 + 纯文本学习包） | 合法可静态托管日文曲源（CC/PCL/免版税） |
| :--- | :--- | :--- | :--- |
| **大陆直连可用性** | ✅ 直连稳定 | ✅ 100% 本地播放，无网络依赖 | ✅ 可静态 CDN 托管，直连稳定 |
| **JS 控速 / 毫秒进度 / 精准 A-B 循环** | ❌ **硬阻塞**：无官方公开可控 JS API | ✅ 完整支持（Web Audio / `<audio>`） | ✅ 完整支持（Web Audio / `<audio>`） |
| **原声 / 伴奏无缝切换** | ❌ 不支持双轨同步 | ✅ 若用户提供双音轨或离线预处理包，可采样级同步切换 | ✅ 部分来源提供 off-vocal/inst 双轨，可原生切换 |
| **音频版权风险** | ⚠️ 商业版权曲多无法外链或受限；逆向直链违约且侵权 | ✅ 站点不托管音频（规避录音制品传播权风险） | ✅ 逐曲核验授权条款后低风险（注意“再分发”边界） |
| **歌词/译文/拆解版权风险** | ⚠️ 同样涉及歌词公开发布权 | 🔴 **重大误区警示**：**不托管音频≠免除歌词版权** | ✅ 仅限选曲自身授权涵盖歌词且允许再分发 |
| **零基础首访体验** | ⚠️ 控件割裂，无法逐字同步高亮 | ❌ 门槛高（需用户自备音频文件） | ✅ 开箱即用，零门槛体验完整闭环 |

> **关键架构判断**：国内主流平台外链 iframe **无法支撑** Song Spark 的核心学习体验（变速不变调、毫秒级逐字同步、精准 A-B 循环与人声/伴奏切换）；在「纯静态前端 + 零付费后端」约束下，**唯一能 100% 兑现全部核心交互的播放引擎是浏览器端本地/同源音频（`<audio>` + Web Audio API）**。内容供给上应采用**双轨组合**：
> 1. **精选内置曲库**：必须选用**逐曲核验允许再分发/网页嵌入且涵盖歌词与（可选）伴奏**的开放授权日文曲目（或原创/合作曲目），绝不可直接静态托管受 JASRAC/NexTone/唱片公司控制的商业歌曲音频或歌词。
> 2. **自定义 Song Pack（音包分离）**：面向用户「自己喜欢的商业日文歌」，由用户本地拖入音频（零后端上传、纯浏览器内存/IndexedDB 播放）。同时必须注意：**公开站点若直接托管受保护商业歌曲的完整歌词、逐句中文翻译或精讲拆解，在日本与我国著作权法下仍构成侵犯信息网络传播权及翻译/翻案权**。

---

## 一、国内主流平台外链 / 嵌入播放器

### 1. Bilibili（`player.bilibili.com/player.html`）

- **官方嵌入形式与参数**：B站站外点播播放器为 [`https://player.bilibili.com/player.html`](https://player.bilibili.com/player.html)，通过 `iframe` 的 QueryString 初始化：`bvid`/`aid`（二选一）、`cid`、`seasonId`/`episodeId`（OGV）、`p`/`page`、`autoplay`（`0`/`1`，受浏览器静音策略限制需配合 `muted=1`）、`danmaku`（`0` 关闭）、`high_quality`（`1` 为最高非大会员画质）、`poster`、`t`（**仅初始加载跳转秒数**，非运行期 seek API）。
- **运行期 JS 控制能力（硬阻塞）**：
  - 官方对普通 UGC/OGV 点播 `player.html` **未公开双向 JS SDK 或官方 `postMessage` 控制协议**（仅直播活动播放器 `live-activity-player.html` 提供有限的状态上报监听事件，如 `playerOperation-*`）。
  - 社区逆向讨论中虽偶尔提及非官方 `postMessage` 指令（`play`/`pause`/`seek`/`getCurrentTime`），但**倍速控制基本不可用**，且受同源策略与 B站前端随时迭代的影响，无法作为公开 MVP 的稳定依赖。
  - **无法实现**：程序化变速不变调、毫秒级时间轴回调、精准无缝 A-B 循环、双轨人声/伴奏切换。
- **防盗链、下架与条款限制**：
  - 逆向解析 B站真实音视频流（DASH/m4a）并在自定义 `<audio>`/`<video>` 中播放，需携带 `Referer: https://www.bilibili.com` 并面对签名过期、CORS 限制及高画质鉴权。
  - B站用户使用协议及开放平台规范禁止未经授权的逆向解析、去除标识或封装为第三方商业/聚合播放器；源视频一旦因版权或 UP 主操作下架，嵌入立即失效。
  - B站会检测 `Referrer`，存在针对特定域名的外链封禁风险。

### 2. 网易云音乐外链播放器（`music.163.com/outchain/player`）

- **官方嵌入形式与参数**：通过 [`https://music.163.com/outchain/player`](https://music.163.com/outchain/player) 以 `iframe` 嵌入，仅支持 `type`（`2` 单曲 / `0` 歌单）、`id`、`auto`（`0`/`1`，同样受浏览器 Autoplay Policy 拦截）、`height`。
- **运行期 JS 控制能力（硬阻塞）**：
  - 严格运行在 `music.163.com` 域下，受浏览器同源策略隔离，**没有任何公开 JS API 或 `postMessage` 控制接口**。无法读取播放进度、无法 seek、无法调速、无法做 A-B 循环。
- **版权与条款限制（硬阻塞）**：
  - **大量商业/付费/热门日文歌曲直接拒绝生成外链**（提示“由于版权保护，无法生成外链”）。过去社区手动拼接 ID 绕过的做法，现因后端鉴权加固，对受保护曲目大多只能显示封面与歌名而无法播放。
  - 根据网易云音乐《服务条款》及 [网易云音乐开放平台](https://open.music.163.com/) 规范，禁止未经授权的数据抓取、逆向解析底层音频流或在第三方产品中聚合商业化使用。

### 3. QQ 音乐（`i.y.qq.com` / 开放平台）

- **网页嵌入现状**：QQ 音乐官方**未面向普通第三方网页公开标准 `iframe` 外链生成工具**。民间流传的 [`https://i.y.qq.com/n2/m/outchain/player/index.html?songid=...&songtype=0`](https://i.y.qq.com/n2/m/outchain/player/index.html) 属于历史/特定 H5 渠道残留的非正式接口，随时可能因 `sign`/`ts`/设备指纹校验变更而失效。
- **运行期 JS 控制与版权限制**：
  - 同源策略完全隔离，**无 JS 播控与进度读取能力**。
  - 版权/VIP 曲目无法在未授权外链中完整播放（仅能试听片段或直接拦截）。
  - 正规接入须走 QQ 音乐开放平台 / TME Connect（需企业授权与账号体系），与「纯静态前端 + 零付费后端」的前提不兼容。

### 小结

| 平台 | 官方点播嵌入 | JS 控速 | 毫秒进度读取 | 精准 Seek / A-B | 商业日文歌可用率 | 适合作为主播放器？ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Bilibili (`player.html`) | 有（仅 URL 初始化） | ❌ 无公开 API | ❌ 无公开 API | ❌ 仅初始 `t` | 取决于 UP 主/版权，易失效 | ❌（最多作外部原曲跳转链接） |
| 网易云音乐 (`outchain/player`) | 有（仅 `type/id/auto`） | ❌ | ❌ | ❌ | ❌ 大量版权拦截 | ❌ |
| QQ 音乐 (`outchain`) | 无正式公开网页工具 | ❌ | ❌ | ❌ | ❌ 拦截且接口不稳定 | ❌ |

> **可行的轻量用法**：国内平台链接（如 B站/网易云网页链接）可作为学习包里的**「去原平台听歌 / 查找音频」外部参考链接**，而非内嵌播放引擎。

---

## 二、「歌曲学习包与音频分离」模式：技术可行性与歌词版权红线

### 1. 浏览器端技术可行性与体验代价

- **技术完全可行（零后端）**：
  - 用户通过 `<input type="file">` 或拖放（Drag & Drop）选择本地音频文件（MP3/M4A/WAV/FLAC/OGG 等），浏览器端直接用 `URL.createObjectURL(file)` 供 `<audio>` 播放，或用 `File.arrayBuffer()` + [`AudioContext.decodeAudioData()`](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/decodeAudioData) 解码进内存供 Web Audio API 精细控制。
  - **数据不出端**：音频仅停留在用户浏览器内存或可选缓存至本地 IndexedDB / OPFS（Origin Private File System），不上传服务器、零带宽成本、零服务端存储风险。
  - **匹配校验要点**：音频版本差异（Single vs Album vs TV size vs MV 前奏）会导致时间轴整体偏移甚至段落不同。学习包应记录参考元数据（音频时长容差、预期前奏参考点、`offsetMs` 手动微调校准），避免硬性绑定单一文件哈希（用户转码/码率不同会导致哈希不一致）。
- **用户体验代价（不可忽视）**：
  - **首访流失高**：零基础学习者打开网页若没有声音、必须先自行去下载音频并拖入，尤其在手机浏览器上，体验阻力极大。
  - **版本对齐心智负担**：同一首日语歌常有 MV 版、音源版、Live 版、短版，用户拖入后可能出现 1–10 秒偏差，需要直观的「一键校准首句起点 / ±0.1s 微调」机制。
  - **双轨获取难度更高**：若想让用户自己切换「原声 / 伴奏」，用户需同时拖入两条音频（或本地预处理工具打包的本地双轨文件）。

### 2. 仅分发「歌词文本 / 译文 / 拆解」的真实版权边界（关键红线）

> **核心警示**：「站点不托管音频、只托管歌词文本 + 译文 + 拆解」**只能规避录音制品权（著作邻接权/母带权）风险，绝不能免除歌词文字本身的著作权风险。**

#### （1）日本法与集体管理机构（JASRAC / NexTone）

- **法律依据**：
  - 日本《著作权法》将音乐作品的歌词视为受保护的著作物；向公众网站上传并在用户请求时展示（即使**免费、非营利、无广告**）构成「公衆送信 / 送信可能化」，**不适用私的使用（第三十条）**（私的使用仅限于个人、家庭内或等同的极小范围）。
  - 歌词的中文翻译、改写涉及**翻译权与翻案权（第二十七条）**，以及著作者人格权中的**同一性保持权**（原文：[日本法令外国語訳データベースシステム](https://www.japaneselawtranslation.go.jp/)）。
- **JASRAC 官方规则与费用**：
  - 官网与非商用明确说明：**非营利、个人网站发布歌词仍须取得利用许诺**；仅有与 JASRAC 签署包括契约的特定博客平台（如部分日本博客）在规定限度内豁免个人歌词粘贴，独立静态站点**不适用**。
  - 个人/非营利独立站通过 [J-TAKT](https://j-takt.jasrac.or.jp/) 申请**非商用配信**（可视化歌词等）参考费率：10 曲以内 **10,000 日元/年**（或 1,000 日元/月；不足 10 曲为 1,200 日元/曲·年，另计消费税）。注意：一旦带有**广告、联盟链接、打赏或商业产品宣传**即视为「商用配信」。
  - **极易踩坑点——翻译权不在 JASRAC 管理范围内**：JASRAC 明确声明**不代管「訳詞（翻译）/ 翻案」许可**。即便缴纳了 JASRAC 歌词展示费，若要公开发布**中文译词/翻译**，仍须**事先逐曲联系音乐出版社（可通过 J-WID 查询）或作词者本人**取得书面许可；对外国作品，非商用 J-TAKT 渠道甚至可能直接无法受理歌词可视化利用。
  - 参考：[JASRAC 公式サイト](https://www.jasrac.or.jp/)、[JASRAC ネットワーク利用案内](https://www.jasrac.or.jp/info/network/pickup/movie.html)。
- **NexTone 官方规则**：
  - NexTone（[nex-tone.co.jp](https://www.nex-tone.co.jp/)）管理的曲目在网站/App 中显示歌词同样属于「インタラクティブ配信（交互式配信）」，须经作品库确认并通过 **PlayN** 系统事前申请许诺、标示许诺编号及结算使用费。

#### （2）中国《著作权法》与中日互惠保护（伯尔尼公约 + MCSC）

- **跨国自动保护**：中日均为《伯尔尼公约》缔约国。依据国民待遇与自动保护原则，日本词曲作品一经创作完成，**在中国大陆自动受《中华人民共和国著作权法》保护**，无需在华登记。
- **集体管理互管协议**：[中国音乐著作权协会（MCSC）](https://www.mcsc.com.cn) 与 JASRAC 签有**相互代表协议**（涵盖表演权、复制权及信息网络传播权等）。中国大陆公开网站向公众展示受 JASRAC 管理的日本歌曲歌词，法理上应经 MCSC 或原权利人许可。
- **中国《著作权法》（2020 年第三次修正，2021 年 6 月 1 日施行）权威条文**（[全国人大网全文](http://www.npc.gov.cn/npc/c30834/202011/848e73f58d4e4c5b82f69d25d46048c6.shtml)）：
  - **第十条第一款第（十二）项（信息网络传播权）**：以有线或无线方式向公众提供，使公众可以在其选定的时间和地点获得作品的权利。纯静态公开网页托管完整歌词，直接落入此项权利范围。
  - **第十条（翻译权）**：翻译权属于著作权人专有财产权；未经许可公开发布完整中文翻译并供公众在线浏览，同时触及翻译权与信息网络传播权。
  - **第二十四条（合理使用）的严格边界**：
    - 第（二）项“适当引用”仅限于评论/说明某问题时**引用已发表作品的少量片段**，**整首完整歌词 + 逐句精讲**通常远超“适当”边界。
    - 第（六）项“为学校课堂教学或者科学研究，翻译、改编……少量复制已经发表的作品，供教学或者科研人员使用，但不得出版发行”，**不适用于面向不特定公众开放的公网学习网站**。
    - 第（一）项“为个人学习、研究或者欣赏，使用他人已经发表的作品”**仅限个人私下使用**，不能豁免站长向公众分发（提供下载/网页展示）的行为。

#### （3）Song Spark 的实务合规分层

| 内容分发形态 | 版权风险等级 | 说明 |
| :--- | :---: | :--- |
| 公开站点托管**商业曲完整歌词 + 中文译文 + 音频** | 🔴 极高 | 同时侵犯信息网络传播权、录音制品权、翻译权 |
| 公开站点托管**商业曲完整歌词 + 中文译文（无音频）** | 🟠 高 | 规避了母带/录音制品权，但**仍侵犯歌词信息网络传播权与翻译权**（中日皆然） |
| 公开站点仅提供**纯工具 + 本地导入规范**，用户**自行制作/私下导入** Song Pack（不从官方站点分发受保护歌词） | 🟢 低 | 最干净的工具化边界；对应个人学习/私下使用场景 |
| 公开站点托管**已逐曲取得授权 / 明确允许再分发的开放授权曲目**（音频+歌词+译文） | 🟢 低 | 需逐曲留存授权证据并遵守署名（BY）、非商用（NC）、相同方式共享（SA）等条件 |
| 公开站点对商业曲仅发布**极少量短句片段语法分析**（不提供整首完整歌词） | 🟡 中低 | 接近“适当引用”/教学说明，但难以支撑完整学唱闭环 |

> **关键设计启示**：如果 Song Spark 是一个**面向公众的公开网站**，则「内置精选曲库」必须以**合法可托管/可再分发的开放授权日文人声曲目**（或获作者直接授权的独立曲目）为基础；若要支持商业热门 J-Pop / 动漫歌，最稳妥的产品形态是**纯前端工具支持用户本地导入「音频 + Song Pack」**（或用户粘贴自己本地取得的歌词后由本地/开源工具解析，不在公网服务器分发受保护完整歌词库）。

---

## 三、可合法直接静态托管的日文人声曲目来源评估

静态托管（部署在 GitHub Pages / Cloudflare Pages / 静态对象存储供全球/大陆用户下载或流式播放）在法律上**同时包含「复制/公衆送信」与「素材再分发」**。选曲时最大的陷阱是：**“免费商用（フリーBGM）”通常≠“允许直接再分发音频文件”！**

### 1. 各来源横向对比

| 来源 | 授权框架 | 是否允许静态托管/再分发音频？ | 歌词/伴奏齐全度 | 选曲代表性与日语学习价值 | 核验/获取难度 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CC 协议曲目（如 [Jamendo](https://www.jamendo.com/) 等独立平台）** | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) / [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) | ✅ **明确允许**（CC BY 可商用；CC BY-NC 仅限非商用；**注意避开 ND 禁止演绎**以免翻译/拆解违约！） | ⚠️ 视作者而定；歌词和 off-vocal 伴奏常不齐全，需单独联系或确认 | 偏独立/实验音乐，纯正慢速清晰日文人声数量有限 | 🟡 中（需逐曲核对无 ND 条款且未另交 JASRAC/NexTone） |
| **Piapro / VOCALOID 创作者作品** | [PCL](https://piapro.jp/license/pcl/summary) + [角色指南](https://piapro.jp/license/character_guideline) + **创作者个人条件** | ⚠️ **仅限逐曲核验**：PCL **只管虚拟歌手角色本身（非营利无偿）**，**不等于歌曲与歌词的再分发授权**！ | ✅ **极高**！大量创作者同时上传「オンボーカル（人声版）」+「オフボーカル/inst（伴奏版）」+ 歌词文本 | ✅ **极高**（日语学习者受众高度重合，N5–N4 叙事与日常词丰富；部分慢速曲吐字清晰） | 🟡 中（建议优先**直接私信/邮件联系作者获取明确书面许可**，并避开已委托 JASRAC/NexTone 的曲目） |
| **OpenTracks（原 DOVA-SYNDROME，2026-09-15 更名）** | 站点独有许可：[opentracks.com/help/articles/license](https://opentracks.com/help/articles/license) | ⚠️ **有条件**：原则允许嵌入免费/付费 App 与 Web 服务，但**禁止将音源作为主要听歌内容流用（如音乐汇总 App）或让人轻易提取素材再分发**；且部分“歌もの”作者有额外约定 | ⚠️ 有“歌もの”（Vocal）分类，部分附带歌词/inst | 🟡 中（质量参差，偏向视频 BGM 风格） | 🔴 **高风险灰区**：Song Spark 属“以歌学语言”，极易触及“以音乐本身为主体播放”条款边界，**不建议未经官方书面确认直接托管** |
| **魔王魂（MaouDamashii）** | [maou.audio/rule](https://maou.audio/rule) | ❌ **禁止素材再分发**（仅允许嵌入游戏/视频等作品，且明确禁止 AI 训练/改编；歌单允许人类翻唱但禁止直接分发原音频文件） | ✅ 有高质量日文歌与卡拉 OK 版，但条款不支持直接作为学歌网站音源库分发 | ✅ 高（经典免费日文人声曲多） | 🔴 需**直接联系作者取得专项授权**，不可仅凭公开条款静态托管 |
| **MusMus** | [musmus.main.jp/info.html](https://musmus.main.jp/info.html) | ❌ **禁止二次分发与非 BGM 目的公开**，须署名 | 偏 BGM 为主 | 🟡 低 | ❌ 不适用 |
| **公有领域（Public Domain）日本传统民谣 / 童谣（词曲已过期）** | 著作权保护期满（日本一般为死后 70 年；中国一般为死后 50 年） | ✅ 词曲本身可自由使用、翻译、拆解、再分发 | ⚠️ **词曲免费≠现代录音免费！** 须自行录制/使用开源歌声合成（如基于合规声库）重新生成人声与伴奏 | 🟡 中（《さくらさくら》《ふるさと》《赤とんぼ》等古词偏多，适合极早期体验但现代口语感弱） | 🟢 低（但需核对每首词曲作者逝世年份，且不能盗用现代歌手录音） |
| **直接合作独立音乐人 / 开源歌声合成原创曲** | 双方书面/CC 授权 | ✅ **最干净可控**：可明确涵盖网页托管、双轨分离、逐句翻译与拆解 | ✅ 可按 Song Spark 规范直接产出标准人声+伴奏+词元对齐数据 | 🟡 取决于合作资源（MVP 只需 3–5 首精选曲即可验证闭环！） | 🟢 推荐（最适合公开 MVP 样板曲库） |

### 2. Piapro / CC 授权的三个实务核验清单

1. **PCL 不涵盖作曲家版权**：[Piapro Character License (PCL)](https://piapro.jp/license/pcl/summary) 只代表 Crypton 社允许非营利无偿使用初音未来等角色形象/声音概念；**词曲本身的著作权仍归创作者个人**。在 Piapro 每首作品页面还必须逐一检查三项图标条件：「非営利目的に限ります（非商用）」「この作品を改変しないで下さい（**不可出现此禁止改変项，否则翻译/切片加工有违约风险**）」「作者の氏名を表示して下さい（署名）」，以及创作者填写的「オリジナルライセンス（自定义说明）」。
2. **注意 DOVA-SYNDROME 已更名**：原日本最大免费 BGM 站 DOVA-SYNDROME 已于 **2026 年 9 月 15 日**更名为 **OpenTracks**（[opentracks.com](https://opentracks.com)），其新许可明确了游戏/应用嵌入边界（特别是 2027-01-01 起新发布节奏/音乐游戏须标注曲名与作曲者，且“以音乐本身供用户收听”的汇总应用仍属禁止范围）。
3. **CC 协议中的 `ND` 陷阱**：若要对日文歌词做注音、词元拆解与中文翻译并打包为 Song Pack，**不能选用 `CC BY-ND` 或 `CC BY-NC-ND`**，因为翻译/改编属于演绎作品（Derivative Work），须选用 **`CC BY 4.0`** 或 **`CC BY-NC 4.0`**（非商业 MVP）/ **`CC BY-SA 4.0`**（注意传染性要求）。

---

## 四、浏览器端 Web Audio API 能力上限与录音回放兼容性

### 1. 变速不变调（Time-Stretching & Pitch Preservation）

浏览器端有两条技术路线，能力与代价差异明显：

| 方案 | 原理与接口 | 浏览器兼容性 | 音质与区间 | 核心局限 / 坑点 |
| :--- | :--- | :--- | :--- | :--- |
| **路线 A：`<audio>` / `HTMLMediaElement.preservesPitch` + `playbackRate`** | 浏览器原生内置 DSP 变速不变调；默认 `preservesPitch = true` | [MDN `preservesPitch`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/preservesPitch)：Chrome/Edge **86+**、Firefox **101+**（旧版 `mozPreservesPitch`）、Safari/iOS Safari **17.2+**（旧版 `webkitPreservesPitch` 3.2/4+），现代主流浏览器全覆盖 | 在 **0.75x – 1.25x** 学歌常用区间内听感良好且 **CPU/内存占用极低** | ① [`playbackRate`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/playbackRate) 有效值一般钳制在 `0.0625–16`，但**低于 `0.25–0.5` 或高于 `4.0` 时浏览器会自动静音**；② **无法做独立升降调（Key/Pitch Shift）**；③ 依赖媒体时钟，**多音轨（原声+伴奏）难以做到严格采样级同步**；④ 降速至 0.5x–0.6x 时不同浏览器算法音质参差（偶有颗粒/颤音感）。 |
| **路线 B：Web Audio API 原生 `AudioBufferSourceNode.playbackRate` / `detune`** | 直接改变采样读取速率 | 全现代浏览器支持 | 不变调？**否！** | **重要误区**：[`AudioBufferSourceNode`](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start) 的 `playbackRate` 和 `detune` 是**变速且变调绑定**的（如磁带/黑胶），**没有 `preservesPitch` 开关**。 |
| **路线 C：Web Audio + `AudioWorklet` / WASM 开源变速不变调库** | 在独立音频线程运行相声码器 / 粒状 / 时域拉伸 DSP | 桌面与现代手机浏览器均支持 `AudioWorklet`（需 HTTPS 或 `localhost`） | **极高**，支持独立控速与独立升降调（±半音） | ① 需额外加载 WASM/Worklet 资产与管理缓冲区；② **引入固有处理延迟**（如 Signalsmith Stretch 默认预设约 40–60 ms，需用其 `inputLatency()`/`outputLatency()` 对齐歌词高亮时间轴）；③ 手机低端机 CPU 消耗高于原生 `<audio>`。 |

**主流开源变速不变调库对比**（均已在 GitHub 官方仓库核实许可）：

- **[Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch)**（[signalsmith-audio.co.uk](https://signalsmith-audio.co.uk)）：作者 Geraint Luff / Signalsmith Audio Ltd，**MIT 许可**。官方提供 **C++ → WASM + `AudioWorklet` Web 包装**（`signalsmith-stretch`）。复音（polyphonic）音乐人声+伴奏混合轨道的变速不变调及升降调质量目前属浏览器端开源标杆，支持流式供数（`.dropBuffers()`）与显式延迟查询（`.latency()` / `.inputLatency()` / `.outputLatency()`），典型预设延迟约 **40–60 ms**。**首选进阶方案**。
- **[SoundTouchJS](https://github.com/cutterbl/SoundTouchJS)**：经典 C++ SoundTouch（WSOLA 时域算法）的 JS/TS 移植，现已改为 **MPL-2.0 许可**（早期为 LGPL-2.1，选型时注意 MPL-2.0 的文件级著佐权要求）。提供 `@soundtouchjs/audio-worklet` 包。在纯人声/单音素材上表现尚可，但复杂流行乐鼓点与混响在慢速下伪影比 Signalsmith Stretch 更明显。
- **[Tone.js](https://github.com/Tonejs/Tone.js)**（[MIT 许可](https://github.com/Tonejs/Tone.js/blob/dev/LICENSE.md)）：偏音乐合成与编曲框架。内置 `PitchShift`（基于延迟线/粒状）和 `GrainPlayer`，在复杂整曲歌声慢放时易产生金属感/回声伪影，**不建议单独用于歌曲高质量变速不变调**（若使用 Tone.js，仍建议挂载 Signalsmith Stretch）。

> **MVP 工程建议**：
> - **默认主路径**：优先用 **Signalsmith Stretch（WASM AudioWorklet）** 或至少在 MVP 第一阶段验证其与双音轨同步播放的 CPU 占用（桌面端轻松胜任，iOS/Android 中端机需实测）；
> - **轻量降级路径**：若只需 **0.6x–1.25x 变速不变调、不需要升降调且接受单混合音轨**，`HTMLMediaElement`（`preservesPitch = true`）是最省内存、零依赖、低功耗的方案。

### 2. 双音轨同步播放与无缝「原声 / 伴奏」切换

- **为何不能用两个 `<audio>` 标签直接对齐？**
  - 两个独立的 `HTMLMediaElement` 各自维护解码时钟与缓冲策略，在 `play()`、`seek`、**变更 `playbackRate`（尤其变速时）**以及标签页切换时极易产生 **几十到数百毫秒的漂移（phasing/echo）**，切换瞬间会有明显错拍或爆音。
- **正确实现方式（Web Audio API 采样级同步）**：
  - 将同一首歌对齐后的「原声（Vocal / Full）」和「伴奏（Instrumental / Off-vocal）」两条音轨通过 `decodeAudioData()` 解码为等长 `AudioBuffer`，用同一 `AudioContext` 时钟调度：
    - 两条 `AudioBufferSourceNode` 在同一个绝对时间点调用 [`start(when, offset)`](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start)（例如 `when = ctx.currentTime + 0.05`）；
    - 分别接入两个 `GainNode`，切换时**不暂停、不重新 seek**，仅用 `linearRampToValueAtTime` / `setTargetAtTime` 做 **15–50 ms 交叉淡化（crossfade）**，实现真正无爆音、零错拍的无缝切换（甚至支持「人声音量滑块 0%–100%」自由混合，若伴奏轨与纯人声轨分开则是最佳形态）。
  - **内存与移动端风险预警**：
    - `AudioBuffer` 为**未压缩 32-bit Float PCM**！一条 4 分钟、44.1 kHz、双声道音频占内存约：4 × 60 × 44,100 × 2 × 4 bytes ≈ **84.7 MB**（48 kHz 则约 **92.2 MB**）。
    - 双音轨同时常驻内存约 **170–185 MB**，再加浏览器解码峰值可能短暂翻倍，在 **iOS Safari**（单标签页内存限制严苛）上切换几首歌若不主动释放（置 `null`、断开节点、关闭/复用 `AudioContext`），存在**页签被系统强杀重载**的风险！
    - 对策：同时只常驻当前曲目（最多 2 轨）；切歌立即释放旧 `AudioBuffer`；如需支持更长歌曲或低内存手机，需考虑单轨降级或流式分片解码 / `Signalsmith Stretch` 流式供数。
  - **变速同步的关键耦合**：如果使用 Signalsmith Stretch 做变速不变调，**只需要把「两条音轨混合后」送进一个 stretch 实例，或将两个独立 stretch 实例严格以相同块步进同步供数**（推荐：若只需 2 档或人声/伴奏增益混合，**在 stretch 节点之前用 `GainNode` 混合两条对齐好的干声，再送入单个 Signalsmith Stretch 节点**——既保证 100% 相位/时间零漂移，又将 WASM CPU 算力直接减半！）。

### 3. 单轨立体声端侧简易「中置消人声」（Mid-Side / `L - R`）的局限

- **技术原理**：利用 Web Audio 的 `ChannelSplitterNode` + `GainNode(-1)` + `ChannelMergerNode`，输出 `L - R`（反相相减），抵消左右声道电平完全一致、处于声场正中央（pan = 0）的信号。
- **实际效果与致命局限（仅可作实验性兜底，不能作为核心卖点）**：
  1. **人声残留严重**：现代 J-Pop / 动漫歌主唱几乎都带**立体声混响（Reverb）、延迟（Delay）、和声（Harmony）及叠唱（Doubled Vocals）**，这些成分位于 L/R 差异中，`L - R` **完全消不掉**，结果常是“人声变得空洞遥远但依然清晰”。
  2. **伴奏严重失真受损**：底鼓（Kick）、贝斯（Bass）、军鼓（Snare）和大量中置主奏乐器同样混在正中央，会被**一并抵消**，音乐瞬间失去低频厚度和节奏冲击力（即使加低通滤波器把低频保留下来再叠加，低音仍浑浊且中频主奏受损）。
  3. **单声道音频完全失效**：若用户拖入单声道音源，`L - R` 结果接近完全静音。
- **结论**：端侧实时 `L - R` **无法达到可用于跟唱验收的伴奏品质**。若需高质量「原声/伴奏切换」，MVP 必须依赖**离线预处理阶段分离的双音轨**（如本地免费开源 Demucs / UVR5）或**创作者原生提供的 off-vocal 伴奏轨**。

### 4. `MediaRecorder` + 回声消除 / 延迟对齐做「本地自查录音回放」的兼容性与注意点

Song Spark 不做自动发音评测，但支持用户「听原曲跟唱 → 录下来 → 对比原曲回放自查」。在全平台 Web 端需避开以下真实工程坑：

#### （1）MIME 容器兼容性差异（必须动态探测）

- 根据 [`MediaRecorder`](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder) 兼容性实践：
  - **Chrome / Edge / Firefox**：优先支持 `audio/webm;codecs=opus` / `audio/webm`。
  - **Safari / iOS Safari**：自 macOS Safari 14.1 / iOS 14.5 支持 `MediaRecorder`，长期以 `audio/mp4`（AAC）为主；**直到 Safari / iOS 18.4 才新增 `audio/webm`（Opus）录制支持**。
  - **工程规则**：**严禁硬编码 `audio/webm` 或 `audio/mp4`**，必须运行时按优先级遍历 `MediaRecorder.isTypeSupported()` 动态选择（并保留不传 `mimeType` 让浏览器自选的兜底）。
- **WebM `duration === Infinity` 经典缺陷**：Chrome 等浏览器用 `MediaRecorder` 录制的 WebM 流式 Blob **默认不在文件头写入 `Duration` 与 `Cues` 索引**，导致直接赋给 `<audio>` 时 `duration` 显示 `Infinity`、**进度条无法拖动 seek**。对策：
  - 回放对比时优先将录制 Blob **解码为 `AudioBuffer`**（`decodeAudioData()`）用 Web Audio 播放（彻底绕过容器时长缺失，还能和原曲采样级对齐回放！）；
  - 若需导出文件供下载，优先选择 `audio/mp4`（支持时）或使用纯前端轻量库（如 `@fix-webm-duration/fix`）修补 EBML 头。

#### （2）耳机 vs 外放与 `echoCancellation` / `noiseSuppression` / `autoGainControl`

- 通过 [`MediaTrackConstraints`](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints) 请求麦克风时：
  - **外放跟唱场景**：必须开启 `echoCancellation: true`（AEC），否则麦克风会录进扬声器播放的原曲，产生严重回声/串音；但注意浏览器的 AEC 针对人声通话优化，**对音乐频段残留较高，且可能在中高频压制/削切用户的歌唱声音**。
  - **佩戴有线/无线耳机场景**：物理隔音已消除回声，建议**提供「我已戴耳机（高保真录制）」开关**，允许关闭 `echoCancellation: false`、`noiseSuppression: false`、`autoGainControl: false`，否则浏览器降噪与自动增益会把长音拉平、吞掉换气与轻声假名辅音（如 `h`/`s`/`t`）。
  - **重要提醒**：`echoCancellation` 等约束仅是**请求（hint）**，不同系统/浏览器实际生效状态必须通过 `audioTrack.getSettings()` 读回检查。

#### （3）录音与原曲的延迟对齐（Latency Calibration）

- 录音回放对比原曲时，若不补偿延迟，用户会明显觉得“自己唱的永远慢半拍”：
  - **硬件输出延迟**：[`AudioContext.baseLatency`](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency)（Safari 14.1+）与 [`AudioContext.outputLatency`](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency)（**Safari 18.4+ 才支持**，旧版 iOS 不可用）可估算从浏览器输出缓冲区到耳机出声的延迟；**蓝牙耳机（如 AirPods）通常有 100–300 ms 额外延迟**，且不同手机回报的 `outputLatency` 并不总是准确。
  - **麦克风输入延迟 + 编码启动延迟**：`MediaRecorder.start()` 到首帧写入之间存在不可忽略的不确定延迟（几十至百毫秒级）。
  - **实务做法**：
    1. 记录按下录音时刻对应的精确原曲播放时间轴 `trackStartOffset` 与 `AudioContext.currentTime`；
    2. 结合 `baseLatency + (outputLatency || 0)` 做**初始自动补偿**；
    3. **必须提供极简手动滑块**（例如 `±500 ms` 偏移微调 / 一键对齐波形起唱点），用户拖动一次即可记住当前设备（有线 vs 蓝牙）的本地偏好值。

#### （4）iOS Safari 专属两大硬坑

1. **静音拨片（Ring/Silent Switch）静音 Web Audio**：iOS 默认将 `AudioContext` 归类为“环境音”，手机拨到静音时用户会完全听不到歌！解决方式：自 **Safari / iOS 16.4+** 起使用 [`navigator.audioSession`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/audioSession)：纯听歌设 `navigator.audioSession.type = 'playback'`；**同时播放原曲并打开麦克风录制时，必须设为 `'play-and-record'`**，否则 iOS 会突然大幅压低原曲输出音量或错误切换听筒通道（注：`navigator.audioSession` 目前在 Safari 16.4+ 完整支持，其他浏览器属于有限实验支持，须做特性检测）。
2. **Bluetooth HFP 通话模式音质骤降**：无论桌面还是手机，一旦蓝牙耳机同时开启「听原曲（输出）」+「蓝牙麦克风（输入）」，系统会自动将蓝牙耳机从高质量 **A2DP 模式**切换至低码率单声道 **HFP/SCO 通话模式**（歌曲瞬间变“电话音质”）。这是操作系统蓝牙协议栈硬限制，Web 端无法绕过；**产品 UI 应明确提示**：推荐使用**设备内置麦克风 + 有线耳机**（或蓝牙听歌时系统输入设备选内置麦克风，以保持 A2DP 音质）。
3. **安全上下文要求**：`getUserMedia()` 与 `AudioWorklet` 均强制要求 **HTTPS**（或本地 `localhost`）。

---

## 五、对 Song Spark MVP 架构设计的综合建议

1. **播放引擎**：放弃任何国内平台 `iframe` 作为主播放器（仅保留作学习包内的「外部原曲参考链接」）。主播放器统一构建在 **本地/同源音频 + Web Audio API** 之上。
2. **变速不变调与双轨架构**：
   - 将「原声/伴奏」双音轨**在离线预处理期或 Song Pack 打包期**做好时长与起点严格对齐；
   - 运行期用 Web Audio 单 `AudioContext` 调度双 `AudioBufferSourceNode` + `GainNode` 无缝交叉淡化；
   - 在混合后的总线后接单一 **[Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch)**（WASM AudioWorklet，MIT）实例实现高质量变速不变调（并预留轻量 `<audio preservesPitch>` 单轨降级开关以应对极低端手机内存问题）。
   - **砍掉“端侧实时 `L - R` 消人声”作为主卖点**（最多作为高级实验开关并明确标注效果有限）。
3. **曲源与版权合规双轨**：
   - **公开托管精选曲库（3–5 首验证闭环）**：**绝对禁止**直接静态托管商业日文歌的音频或完整歌词/中文译文；应通过**逐曲联系 Piapro/独立音乐人取得明确授权**，或选用严格核验无 `ND` 条款且未交 JASRAC/NexTone 管理的 `CC BY` / `CC BY-NC` 日文人声曲目（含明确歌词与伴奏授权）。
   - **自定义 Song Pack（音频 + 学习包分离）**：面向商业热门歌，Song Spark 定位为**纯前端本地播放器与学习工作台**——由用户本地拖入音频及个人学习包，不经服务端上传或公网分发受保护完整歌词。
4. **本地自查录音回放**：采用 `MediaRecorder`（动态探测 MIME，优先 `audio/mp4` 或回放时直接 `decodeAudioData` 绕开 WebM `Infinity` 时长问题）；提供「已戴耳机」开关控制 AEC/NS/AGC；接入 `navigator.audioSession`（Safari 16.4+）；并提供「录音偏移 ±500 ms 手动微调」及蓝牙 HFP 音质降级友好提示。
