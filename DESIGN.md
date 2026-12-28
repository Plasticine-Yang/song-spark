---
schema: plasticine-design/v1
name: "Octopot"
mode: operate
dials:
  variance: 6
  motion: 6
  density: 6
colors:
  bg: "oklch(0.946 0.008 74.0)"
  surface: "oklch(0.980 0.005 78.0)"
  surface-raised: "oklch(0.994 0.003 80.0)"
  surface-recessed: "oklch(0.908 0.009 75.0)"
  border: "oklch(0.862 0.010 75.0)"
  ink: "oklch(0.195 0.024 278.0)"
  ink-muted: "oklch(0.455 0.012 75.0)"
  accent: "oklch(0.525 0.168 27.5)"
  accent-ink: "oklch(0.992 0.004 75.0)"
  navy: "oklch(0.215 0.032 278.0)"
  navy-soft: "oklch(0.285 0.036 290.0)"
  coral: "oklch(0.668 0.152 28.5)"
  coral-soft: "oklch(0.915 0.036 28.0)"
  sage-light: "oklch(0.881 0.019 166.3)"
  sage-mist: "oklch(0.846 0.021 166.0)"
  sage-deep: "oklch(0.797 0.024 172.7)"
  amber: "oklch(0.755 0.125 81.0)"
  success: "oklch(0.495 0.132 156.0)"
  danger: "oklch(0.515 0.180 25.0)"
typography:
  display: "'Plus Jakarta Sans', 'PingFang SC', 'Noto Sans SC', sans-serif"
  body: "'Inter', 'PingFang SC', 'Noto Sans SC', sans-serif"
  mono: "'JetBrains Mono', ui-monospace, 'SFMono-Regular', monospace"
  base-size: "14px"
  line-height: 1.45
radius:
  sm: "10px"
  md: "16px"
  lg: "22px"
  xl: "44px"
  full: "9999px"
motion:
  fast: "140ms"
  base: "280ms"
  exit: "180ms"
  ease: "cubic-bezier(0.22, 1, 0.36, 1)"
  spring: "cubic-bezier(0.34, 1.18, 0.64, 1)"
gallery:
  category: playful-craft
  theme: light
  summary: "鼠尾草雾绿舞台与暖陶白移动点餐界面：灵动岛探出的 3D 珊瑚章鱼触手抢菜入袋、拉伸褶皱刷新与深靛悬浮胶囊底栏。"
  tagline: "Tactile bone-cream mobile ordering on a celadon mist stage, featuring a glossy coral tentacle emerging from the Dynamic Island to snatch dishes and pull-to-refresh."
  fonts: "Plus Jakarta Sans / Inter"
  swatches: ["#c0d1c9", "#f1ede8", "#171929", "#bc4238", "#e26c5d"]
---

# Octopot × Song Spark

> Warm stoneware bone-cream language-learning studio resting on a soft celadon mist stage, anchored by obsidian-navy floating capsules and dual-track coral accents.

## Visual North Star

- **产品定位与受众**：面向通过学唱喜欢的日语歌曲习得语言的学习者。外层以柔和青瓷雾绿对角渐变舞台衬托温润暖陶白工作台画布，将复杂的歌词拆解、音拍拼读与双轨跟唱转化为有温度、有触感反馈的学习器物。
- **材质隐喻与标志性母题**：哑光粗陶釉面（Bone-Cream Stoneware）、湿润珊瑚陶土点缀（Coral Clay）与深靛黑磨砂胶囊（Obsidian-Navy Capsules）。
- **单一视觉锚点**：
  - **曲库页**：`精选曲库` Display 主标与深靛 4 步微课闭环横幅（右侧配釉白×珊瑚黑胶唱盘矢量插画）领衔，下方单层釉白曲目卡片网格清晰铺陈。
  - **学习工作台**：左侧/顶部深靛激活乐段导航与凹槽阶段步进器收拢流程；中央单层釉白歌词/拆解/自测卡与 Step 4 深靛高对比提词器聚焦阅读；底部深靛悬浮胶囊播放坞收束双轨操控。
- **双轨珊瑚色律（Named Rule）**：高对比深陶红 `accent`（`oklch(0.525 0.168 27.5)`）承担亮底可读文字、关键强调、分拍分隔符混色与主徽标底色；明润 `coral`（`oklch(0.668 0.152 28.5)`）仅用于深靛 `navy` 表面上的高亮读数、进度填充与纯矢量插画点缀。
- **单层釉白法则（Named Rule）**：严禁卡片套卡片。外层工作台直接落于暖陶白 `bg`；功能模块仅为单层 `surface` 釉白卡片或深靛容器，内部列表用 `1px` 细线或无边框浅凹底分层。

## Colors

| Token | Value | Role |
|-------|-------|------|
| `bg` | `oklch(0.946 0.008 74.0)` | 暖陶白工作台主画布 |
| `surface` | `oklch(0.980 0.005 78.0)` | 单层釉白曲目卡、歌词卡、拆解卡、自测卡与抽屉条目 |
| `surface-raised` | `oklch(0.994 0.003 80.0)` | 分段胶囊亮色激活滑块、深靛底上的播放白按钮 |
| `surface-recessed` | `oklch(0.908 0.009 75.0)` | 分段规格槽、阶段步进槽、滑块轨道与进度底轨 |
| `border` | `oklch(0.862 0.010 75.0)` | 1px 温润石纹细线 |
| `ink` | `oklch(0.195 0.024 278.0)` | 深靛炭黑主标题、歌词正文与主要读数 |
| `ink-muted` | `oklch(0.455 0.012 75.0)` | 暖石灰副标题、罗马音与说明文本 |
| `accent` | `oklch(0.525 0.168 27.5)` | 高对比深陶红（亮底强调文字、计数丸、省略助词高亮、范围滑块手柄） |
| `accent-ink` | `oklch(0.992 0.004 75.0)` | `accent` 与 `navy` 实心表面上的暖白文字 |
| `navy` | `oklch(0.215 0.032 278.0)` | 悬浮播放坞、激活乐段/阶段胶囊、推广横幅、提词器底与主 CTA |
| `navy-soft` | `oklch(0.285 0.036 290.0)` | 深靛横幅与提词器右上柔和暗李紫渐变层 |
| `coral` | `oklch(0.668 0.152 28.5)` | 仅限深靛底高亮读数、进度填充与黑胶/品牌矢量插画 |
| `coral-soft` | `oklch(0.915 0.036 28.0)` | 词元选中态、省略助词浅底与文本选区背景 |
| `sage-light` | `oklch(0.881 0.019 166.3)` | 桌面青瓷雾绿舞台左上高光 |
| `sage-mist` | `oklch(0.846 0.021 166.0)` | 桌面青瓷雾绿舞台中段底色 |
| `sage-deep` | `oklch(0.797 0.024 172.7)` | 桌面青瓷雾绿舞台右下沉稳色 |
| `amber` | `oklch(0.755 0.125 81.0)` | 辅助评分/提示星标填充 |
| `success` | `oklch(0.495 0.132 156.0)` | 通关状态、推荐首学与自检勾选框 |
| `danger` | `oklch(0.515 0.180 25.0)` | 异常提醒、错误反馈与录音中状态 |

WCAG AA 对比度校验：`ink/bg`（15.64:1）、`ink/surface`（17.30:1）、`ink-muted/bg`（6.22:1）、`ink-muted/surface`（6.88:1）、`accent-ink/accent`（5.74:1）、`accent/bg`（5.01:1）、`accent/surface`（5.54:1）、`accent-ink/navy`（17.18:1）、`coral/navy`（5.45:1）。

## Typography

- **Display**：`'Plus Jakarta Sans', 'PingFang SC', 'Noto Sans SC', sans-serif` —— 用于品牌名、曲库主标、深靛横幅标题与各步卡标题（字重 700–800，字距 `-0.025em` 至 `-0.035em`）。
- **Body**：`'Inter', 'PingFang SC', 'Noto Sans SC', sans-serif` —— 用于界面标签、导航、按钮、翻译与注释（基础字号 `14px`，行高 `1.45`）。
- **Japanese Lyrics**：`"Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", "Meiryo", sans-serif` —— 用于假名、汉字歌词与词元。
- **Mono / Numerals**：`'JetBrains Mono', ui-monospace, 'SFMono-Regular', monospace` —— 配合 `font-variant-numeric: tabular-nums` 渲染播放时间戳、乐句编号、进度百分比、录音时长与偏移毫秒。

### 罗马音分拍法则（Mora Dot Separation）

- 多拍日语词块在罗马音层按拍（mora）通过 CSS `::before { content: '·'; }` 渲染淡色中点轻分隔（如 `shi·a·wa·se`、`re·shi·pi`、`ko·n·ya`、`ha·ji·me·yo·u`、`mot·to`）。
- 中点为纯视觉装饰伪元素（`user-select: none; pointer-events: none`），DOM 文本与复制粘贴仍保持原始连续拼写，兼顾直读切音与搜索/无障碍一致性。

## Spacing & Layout

- 遵循 **4px 基础栅格**，圆角统一消费 `10px (sm) / 16px (md) / 22px (lg) / 44px (xl) / 9999px (full)`。
- **桌面端（`>= 640px`）**：满屏青瓷雾绿对角渐变外舞台中置入暖陶白工作台容器（`surface/bg` 明度分层与柔和落地影）。
- **移动端（`< 640px`）**：隐藏青瓷外框，暖陶白画布无缝铺满视口，底部深靛播放坞兼顾 `env(safe-area-inset-bottom)`；可点击控件保证 `>= 44×44px` 或紧凑工具栏 `>= 36px` 触控热区。

## Components

1. **品牌标识与黑胶唱盘插画**：深靛圆角品牌徽记 + 珊瑚陶土音符；曲库页深靛推广横幅右侧配置斜置釉白×珊瑚黑胶唱盘矢量插画。
2. **凹槽分段胶囊（SegmentedCapsule）**：`surface-recessed` 轨道内建平滑位移滑块指示器，用于注音档位、译文切换、自测模式、录音范围与对比回放模式。
3. **单层釉白内容卡**：`22px` 圆角、`1px` 温润石纹细边；卡内歌词行、表达细节与自检清单均以细线分隔。
4. **深靛高对比跟唱提词器（TeleprompterPanel）**：`navy → navy-soft` 渐变舞台，激活句以柔和珊瑚边与暖白日文突出，分拍罗马音在深底上使用珊瑚混色中点。
5. **深靛悬浮胶囊播放坞（GlobalPlayerBar）**：Ref 隔离高频进度条 + 釉白/珊瑚播放圆钮 + 亮暖白内胶囊激活监听模式 + 深陶红/亮暖白倍速与循环胶囊。
6. **定制原生表单控件**：`appearance: none` 滑块（`.octo-range`）与圆角勾号复选框（`.octo-checkbox`），彻底消除浏览器默认控件外观。

## Motion Thesis

- **Focal Moment（主角时刻）**：在曲库与学习工作台切换、弹层（词元详情、收藏抽屉、单曲收获卡）展开时，以柔和缩放与位移呈现陶土器物落位感；分段胶囊滑块经 `transform: translateX()` 连续滑移。
- **Continuity（状态连续性）**：注音档位、译文、自测模式、录音范围与对比回放统一使用 `SegmentedCapsule` 滑块指示器解释状态切换来源；进度条通过 `transform: scaleX()` 平滑更新。
- **Feedback（即时触感）**：所有按钮与卡片支持 `.octo-press` 按压微缩（`scale(0.97)`，`--pd-motion-fast: 140ms`）与仅限精密指针环境的悬停抬升。
- **Budget（性能与频率预算）**：全部过渡严格限定在 `transform`、`opacity`、`background-color`、`border-color`、`color` 等合成友好属性，高频播放时间通过 DOM ref 隔离零 React 重渲染；完整响应 `@media (prefers-reduced-motion: reduce)`。

## Do's and Don'ts

- **Do**：严格区分高对比深陶红 `accent`（亮底文字与关键标签）和明润 `coral`（仅限深靛底高亮与插画）。
- **Do**：所有时间戳、百分比、计数器、偏移量与时长使用 `tabular-nums`；全站图标统一单套线性 SVG，零 Emoji UI 图标。
- **Don't**：禁止紫粉霓虹渐变、卡片套卡片、标题上方全大写眉标药丸、裸原生矩形 focus 框、裸原生表单控件、`transition-all`、`animate-pulse` 装饰点与 `ease-in` 缓动。
