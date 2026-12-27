// Variant A — 分栏精学工作台 (Split Studio)
// Structural shape: top segment bar + persistent 2-column split (56% lyric stage / 44% inspector) + docked transport bar.
import { RECIPE_SONG_PACK } from '../data/recipe-song-pack.js';
import { STAGES, READING_AIDS, getSegment, getAllLines, getLineById } from '../state.js';
import {
  escapeHtml,
  isLineActiveByTime,
  renderTokensHtml,
  renderTokenInspectorCard,
  renderExpressionsHtml,
  renderRecallPanelHtml,
  renderSelfCheckStudioHtml,
  renderTransportInnerHtml,
  renderTakeawayModalHtml,
} from '../ui-helpers.js';

export function renderVariantA(state) {
  const seg = getSegment();
  const activeLine = getLineById(state.activeLineId).line;
  const displayLines = state.viewMode === 'free' ? getAllLines() : seg.lines;

  const segTabs = RECIPE_SONG_PACK.segments
    .map((s) => {
      const done = state.completedSegments[s.id];
      const active = state.viewMode === 'guided' && s.id === seg.id;
      return `
        <button class="va-seg-tab${active ? ' is-active' : ''}${done ? ' is-done' : ''}" data-select-seg="${s.id}">
          ${escapeHtml(s.shortLabel)}
          ${s.recommended ? '<span class="mini-rec">推荐</span>' : ''}
          ${done ? '<span class="mini-dot">✓</span>' : ''}
        </button>
      `;
    })
    .join('');

  const stageBar =
    state.viewMode === 'guided'
      ? `
      <div class="va-stage-bar">
        ${STAGES.map(
          (st) => `<button class="va-stage-pill${state.stage === st.id ? ' is-active' : ''}" data-select-stage="${st.id}"><span class="st-num">${st.num}</span>${st.label}</button>`
        ).join('')}
      </div>`
      : `<div class="va-stage-bar"><span class="badge">整曲自由歌词台</span><span class="muted">轻点任意乐句立即播放并查看右侧语言拆解</span></div>`;

  const aidControls = `
    <div class="va-aid-row">
      <div class="pill-group">
        ${READING_AIDS.map((a) => `<button class="${state.readingAid === a.id ? 'is-active' : ''}" data-set-aid="${a.id}" title="${a.desc}">${a.label}</button>`).join('')}
      </div>
      <div class="pill-group">
        <button class="${state.translationMode === 'natural' ? 'is-active' : ''}" data-set-trans="natural">意译</button>
        <button class="${state.translationMode === 'literal' ? 'is-active' : ''}" data-set-trans="literal">直译</button>
        <button class="${state.translationMode === 'hidden' ? 'is-active' : ''}" data-set-trans="hidden">隐藏</button>
      </div>
      <button class="btn-chip" data-preset="slow-vocal">🎧 0.75x 清唱听咬字</button>
    </div>
  `;

  const linesHtml = displayLines
    .map((line) => {
      const isFocus = line.id === state.activeLineId;
      const isNow = isLineActiveByTime(line);
      const isPeeked = state.peekedLineId === line.id;
      const effectiveAid = isPeeked ? 'starter' : state.readingAid;
      const showTrans = isPeeked || state.translationMode !== 'hidden';
      const transText = state.translationMode === 'literal' ? line.literalZh : line.naturalZh;
      const needsPeekBtn = state.readingAid !== 'starter' || state.translationMode === 'hidden';
      return `
        <div class="va-line${isFocus ? ' is-focus' : ''}${isNow ? ' is-now' : ''}" data-focus-line="${escapeHtml(line.id)}">
          <div class="va-line-main">
            <div class="va-tokens">${renderTokensHtml(line, effectiveAid)}</div>
            ${showTrans ? `<div class="va-trans${state.translationMode === 'literal' ? ' is-literal' : ''}">${escapeHtml(transText)}</div>` : ''}
          </div>
          <div class="va-line-side">
            ${needsPeekBtn ? `<button class="btn-peek" data-peek-line="${escapeHtml(line.id)}" title="临时偷看注音与译文">${isPeeked ? '收起' : '偷看'}</button>` : ''}
            <button class="btn-play-line" data-play-line="${escapeHtml(line.id)}" title="播放此句">▶</button>
          </div>
        </div>
      `;
    })
    .join('');

  // Adaptive right inspector panel
  let inspectorHtml = '';
  if (state.viewMode === 'guided' && state.stage === 'recall') {
    inspectorHtml = `
      <div class="va-insp-section">
        <div class="va-insp-title">Step 3 · 轻提取自测（无需日文打字）</div>
        ${renderRecallPanelHtml(seg)}
      </div>
    `;
  } else if (state.viewMode === 'guided' && state.stage === 'sing') {
    inspectorHtml = `
      <div class="va-insp-section">
        <div class="va-insp-title">Step 4 · 跟唱验收与自查录音</div>
        <div class="preset-row">
          <button class="btn-chip" data-preset="warmup">1. 0.75x 原唱热身</button>
          <button class="btn-chip" data-preset="guide-no-romaji">2. 微导唱 · 去罗马音</button>
          <button class="btn-chip" data-preset="inst-challenge">3. 纯伴奏 · 零注音</button>
        </div>
        ${renderSelfCheckStudioHtml(seg)}
      </div>
    `;
  } else {
    const notesHtml = (activeLine.lyricNotes || [])
      .map((n) => `<div class="note-item"><span class="note-tag">${escapeHtml(n.tag)}</span><span>${escapeHtml(n.text)}</span></div>`)
      .join('');
    inspectorHtml = `
      <div class="va-insp-section">
        <div class="va-insp-title">当前乐句拆解 <span class="muted">${escapeHtml(activeLine.id)}</span></div>
        <div class="va-gloss-box">
          <div class="gloss-row"><span class="gloss-label">自然意译</span><span>${escapeHtml(activeLine.naturalZh)}</span></div>
          <div class="gloss-row"><span class="gloss-label">结构直译</span><span>${escapeHtml(activeLine.literalZh)}</span></div>
        </div>
        ${notesHtml ? `<div class="note-list">${notesHtml}</div>` : ''}
        <div class="va-sub-title">词元详解（点击左侧词块切换）</div>
        ${renderTokenInspectorCard()}
      </div>
      <div class="va-insp-section">
        <div class="va-insp-title">本乐段可迁移表达（${seg.expressions.length} 条 · 附口语参考音）</div>
        ${renderExpressionsHtml(seg)}
      </div>
    `;
  }

  return `
    <div class="va-shell">
      <header class="va-header">
        <div class="va-brand">
          <span class="brand-mark">♪</span>
          <div>
            <div class="brand-title">${escapeHtml(RECIPE_SONG_PACK.title)} <span class="brand-artist">· ${escapeHtml(RECIPE_SONG_PACK.artist)}</span></div>
            <div class="brand-sub">${escapeHtml(RECIPE_SONG_PACK.levelHint)} · 原型端侧模拟分轨（正式版为离线精分双轨）</div>
          </div>
        </div>
        <div class="va-header-right">
          <div class="pill-group">
            <button class="${state.viewMode === 'guided' ? 'is-active' : ''}" data-set-view="guided">引导模式</button>
            <button class="${state.viewMode === 'free' ? 'is-active' : ''}" data-set-view="free">整曲自由台</button>
          </div>
          <button class="btn-chip" data-open-summary>★ 收获 (${state.collectedExprIds.size})</button>
        </div>
      </header>

      <nav class="va-seg-nav">${segTabs}</nav>

      <main class="va-split">
        <section class="va-left">
          ${stageBar}
          ${aidControls}
          <div class="va-lyrics-list">${linesHtml}</div>
        </section>
        <aside class="va-right">
          ${inspectorHtml}
        </aside>
      </main>

      <footer class="va-transport">
        ${renderTransportInnerHtml()}
      </footer>
      ${renderTakeawayModalHtml(RECIPE_SONG_PACK.segments)}
    </div>
  `;
}
