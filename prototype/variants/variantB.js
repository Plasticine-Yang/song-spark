// Variant B — 沉浸单栏剧场 (Lyric Theater)
// Structural shape: serene centered single-column theater (Apple Music Lyrics aesthetic, zero permanent sidebar)
// + inline tap-to-peek popover + floating top controls + on-demand overlay focus drawer.
import { RECIPE_SONG_PACK } from '../data/recipe-song-pack.js';
import { READING_AIDS, LISTENING_MODES, RATES, getSegment, getAllLines, getLineById } from '../state.js';
import {
  escapeHtml,
  formatTime,
  isLineActiveByTime,
  renderTokensHtml,
  renderTokenInspectorCard,
  renderExpressionsHtml,
  renderRecallPanelHtml,
  renderSelfCheckStudioHtml,
  renderTakeawayModalHtml,
} from '../ui-helpers.js';

export function renderVariantB(state) {
  const seg = getSegment();
  const activeLine = getLineById(state.activeLineId).line;
  const displayLines = state.viewMode === 'free' ? getAllLines() : seg.lines;
  const pct = state.duration > 0 ? Math.min(100, (state.currentTime / state.duration) * 100) : 0;

  const linesHtml = displayLines
    .map((line) => {
      const isFocus = line.id === state.activeLineId;
      const isNow = isLineActiveByTime(line);
      const isPeeked = state.peekedLineId === line.id;
      const effectiveAid = isPeeked ? 'starter' : state.readingAid;
      const showTrans = isPeeked || state.translationMode !== 'hidden';
      const transText = state.translationMode === 'literal' ? line.literalZh : line.naturalZh;

      const peekPopover = isPeeked
        ? `
        <div class="vb-peek-pop">
          <div><strong>直译结构：</strong>${escapeHtml(line.literalZh)}</div>
          ${(line.lyricNotes || []).map((n) => `<div class="vb-peek-note"><span class="note-tag">${escapeHtml(n.tag)}</span>${escapeHtml(n.text)}</div>`).join('')}
        </div>`
        : '';

      return `
        <article class="vb-line${isFocus ? ' is-focus' : ''}${isNow ? ' is-now' : ''}" data-focus-line="${escapeHtml(line.id)}">
          <div class="vb-tokens">${renderTokensHtml(line, effectiveAid)}</div>
          ${showTrans ? `<div class="vb-trans">${escapeHtml(transText)}</div>` : ''}
          ${
            isFocus
              ? `<div class="vb-inline-tools">
                  <button class="vb-mini-btn" data-play-line="${escapeHtml(line.id)}">▶ 单句播</button>
                  <button class="vb-mini-btn" data-peek-line="${escapeHtml(line.id)}">${isPeeked ? '收起提示' : '偷看直译'}</button>
                  <button class="vb-mini-btn" data-open-drawer="breakdown">拆解这句</button>
                </div>`
              : ''
          }
          ${peekPopover}
        </article>
      `;
    })
    .join('');

  // On-demand overlay drawer
  let drawerBody = '';
  if (state.drawerOpen) {
    if (state.drawerTab === 'breakdown') {
      const notesHtml = (activeLine.lyricNotes || [])
        .map((n) => `<div class="note-item"><span class="note-tag">${escapeHtml(n.tag)}</span><span>${escapeHtml(n.text)}</span></div>`)
        .join('');
      drawerBody = `
        <div class="vb-drawer-sec">
          <h4>${escapeHtml(activeLine.id)} · 结构与特殊现象</h4>
          <div class="va-gloss-box">
            <div class="gloss-row"><span class="gloss-label">自然意译</span><span>${escapeHtml(activeLine.naturalZh)}</span></div>
            <div class="gloss-row"><span class="gloss-label">结构直译</span><span>${escapeHtml(activeLine.literalZh)}</span></div>
          </div>
          ${notesHtml ? `<div class="note-list">${notesHtml}</div>` : ''}
        </div>
        <div class="vb-drawer-sec">
          <h4>词元详解</h4>
          ${renderTokenInspectorCard()}
        </div>
      `;
    } else if (state.drawerTab === 'expressions') {
      drawerBody = `<div class="vb-drawer-sec"><h4>可迁移日常表达（附口语参考音）</h4>${renderExpressionsHtml(seg)}</div>`;
    } else if (state.drawerTab === 'recall') {
      drawerBody = `<div class="vb-drawer-sec"><h4>轻提取自测</h4>${renderRecallPanelHtml(seg)}</div>`;
    } else if (state.drawerTab === 'sing') {
      drawerBody = `
        <div class="vb-drawer-sec">
          <div class="preset-row">
            <button class="btn-chip" data-preset="warmup">0.75x 热身</button>
            <button class="btn-chip" data-preset="guide-no-romaji">微导唱·去罗马音</button>
            <button class="btn-chip" data-preset="inst-challenge">纯伴奏·零注音</button>
          </div>
          ${renderSelfCheckStudioHtml(seg)}
        </div>
      `;
    }
  }

  return `
    <div class="vb-shell">
      <header class="vb-top-pill">
        <div class="vb-song-mini">
          <span class="vb-title">${escapeHtml(RECIPE_SONG_PACK.title)}</span>
          <span class="vb-artist">${escapeHtml(RECIPE_SONG_PACK.artist)}</span>
        </div>
        <div class="vb-seg-scroll">
          ${RECIPE_SONG_PACK.segments
            .map(
              (s) => `<button class="vb-seg-btn${state.viewMode === 'guided' && s.id === seg.id ? ' is-active' : ''}" data-select-seg="${s.id}">${escapeHtml(s.shortLabel)}${state.completedSegments[s.id] ? ' ✓' : ''}</button>`
            )
            .join('')}
          <button class="vb-seg-btn${state.viewMode === 'free' ? ' is-active' : ''}" data-set-view="${state.viewMode === 'free' ? 'guided' : 'free'}">${state.viewMode === 'free' ? '回乐段' : '整曲'}</button>
        </div>
        <div class="pill-group vb-aid-pill">
          ${READING_AIDS.map((a) => `<button class="${state.readingAid === a.id ? 'is-active' : ''}" data-set-aid="${a.id}">${a.label}</button>`).join('')}
        </div>
      </header>

      <main class="vb-stage">
        <div class="vb-stage-caption">
          <span>${state.viewMode === 'free' ? '整曲自由剧场' : escapeHtml(seg.title)}</span>
          <span class="vb-caption-dot">·</span>
          <span>点击任意歌词居中播放或偷看提示 · 原型端侧模拟分轨</span>
        </div>
        <div class="vb-lyrics-col">${linesHtml}</div>
      </main>

      <div class="vb-floating-dock">
        <div class="vb-dock-top">
          <button class="vb-play-btn" data-toggle-play>${state.isPlaying ? '⏸' : '▶'}</button>
          <span class="mono vb-time">${formatTime(state.currentTime)}</span>
          <input class="scrub-bar vb-scrub" type="range" min="0" max="${state.duration || 221.5}" step="0.1" value="${state.currentTime}" style="--pct:${pct}%" data-scrub />
          <div class="pill-group vb-dark-group">
            ${RATES.map((r) => `<button class="${state.playbackRate === r ? 'is-active' : ''}" data-set-rate="${r}">${r}x</button>`).join('')}
          </div>
          <div class="pill-group vb-dark-group">
            ${LISTENING_MODES.map((m) => `<button class="${state.listeningMode === m.id ? 'is-active' : ''}" data-set-mode="${m.id}">${m.label}</button>`).join('')}
          </div>
        </div>
        <div class="vb-dock-actions">
          <button class="vb-act-btn${state.drawerOpen && state.drawerTab === 'breakdown' ? ' is-active' : ''}" data-open-drawer="breakdown">📖 拆解当前句</button>
          <button class="vb-act-btn${state.drawerOpen && state.drawerTab === 'expressions' ? ' is-active' : ''}" data-open-drawer="expressions">✨ 可迁移表达 (${seg.expressions.length})</button>
          <button class="vb-act-btn${state.drawerOpen && state.drawerTab === 'recall' ? ' is-active' : ''}" data-open-drawer="recall">🧠 轻提取自测</button>
          <button class="vb-act-btn${state.drawerOpen && state.drawerTab === 'sing' ? ' is-active' : ''}" data-open-drawer="sing">🎤 录音与验收</button>
          <button class="vb-act-btn" data-open-summary>★ 收获 (${state.collectedExprIds.size})</button>
        </div>
      </div>

      ${
        state.drawerOpen
          ? `
          <div class="vb-drawer-backdrop" data-close-drawer>
            <aside class="vb-drawer" onclick="event.stopPropagation()">
              <div class="vb-drawer-head">
                <div class="pill-group">
                  <button class="${state.drawerTab === 'breakdown' ? 'is-active' : ''}" data-drawer-tab="breakdown">拆解</button>
                  <button class="${state.drawerTab === 'expressions' ? 'is-active' : ''}" data-drawer-tab="expressions">表达</button>
                  <button class="${state.drawerTab === 'recall' ? 'is-active' : ''}" data-drawer-tab="recall">提取</button>
                  <button class="${state.drawerTab === 'sing' ? 'is-active' : ''}" data-drawer-tab="sing">验收</button>
                </div>
                <button class="btn-ghost" data-close-drawer>收起 ✕</button>
              </div>
              <div class="vb-drawer-content">${drawerBody}</div>
            </aside>
          </div>`
          : ''
      }
      ${renderTakeawayModalHtml(RECIPE_SONG_PACK.segments)}
    </div>
  `;
}
