// Variant C — 闯关微课卡片流 (Guided Card Flow)
// Structural shape: left 240px chapter rail + single focused step card canvas (one clear job at a time).
import { RECIPE_SONG_PACK } from '../data/recipe-song-pack.js';
import { STAGES, READING_AIDS, LISTENING_MODES, RATES, getSegment, getAllLines, getLineById } from '../state.js';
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

export function renderVariantC(state) {
  const seg = getSegment();
  const activeLine = getLineById(state.activeLineId).line;
  const lineIdx = Math.max(0, seg.lines.findIndex((l) => l.id === state.activeLineId));
  const doneCount = Object.keys(state.completedSegments).length;
  const pct = state.duration > 0 ? Math.min(100, (state.currentTime / state.duration) * 100) : 0;

  const railChapters = RECIPE_SONG_PACK.segments
    .map((s) => {
      const done = state.completedSegments[s.id];
      const active = state.viewMode === 'guided' && s.id === seg.id;
      return `
        <button class="vc-chapter${active ? ' is-active' : ''}" data-select-seg="${s.id}">
          <div class="vc-ch-top">
            <span class="vc-ch-title">${escapeHtml(s.shortLabel)}</span>
            ${s.recommended ? '<span class="mini-rec">推荐首学</span>' : ''}
            ${done ? '<span class="mini-dot">✓</span>' : ''}
          </div>
          <div class="vc-ch-sub">${s.lines.length} 句 · ${done ? escapeHtml(done.badge) : '待验收'}</div>
        </button>
      `;
    })
    .join('');

  let cardHtml = '';
  if (state.viewMode === 'free') {
    const allLines = getAllLines();
    cardHtml = `
      <div class="vc-card vc-free-card">
        <div class="vc-card-head">
          <div>
            <h2>整曲自由歌词台</h2>
            <p class="muted">不受微课步骤约束，自由点播任意乐句或切换注音档位。</p>
          </div>
          <div class="pill-group">
            ${READING_AIDS.map((a) => `<button class="${state.readingAid === a.id ? 'is-active' : ''}" data-set-aid="${a.id}">${a.label}</button>`).join('')}
          </div>
        </div>
        <div class="va-lyrics-list">
          ${allLines
            .map(
              (line) => `
              <div class="va-line${line.id === state.activeLineId ? ' is-focus' : ''}${isLineActiveByTime(line) ? ' is-now' : ''}" data-focus-line="${escapeHtml(line.id)}">
                <div class="va-line-main">
                  <div class="va-tokens">${renderTokensHtml(line, state.readingAid)}</div>
                  <div class="va-trans">${escapeHtml(line.naturalZh)}</div>
                </div>
                <div class="va-line-side"><button class="btn-play-line" data-play-line="${escapeHtml(line.id)}">▶</button></div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  } else {
    const stepper = `
      <div class="vc-stepper">
        ${STAGES.map(
          (st) => `
          <button class="vc-step${state.stage === st.id ? ' is-active' : ''}" data-select-stage="${st.id}">
            <span class="vc-step-num">${st.num}</span>
            <span>${st.label}</span>
          </button>`
        ).join('')}
      </div>
    `;

    let innerCard = '';
    if (state.stage === 'hear') {
      innerCard = `
        <div class="vc-card">
          <div class="vc-card-eyebrow">STEP 1 · 听感入场（${escapeHtml(seg.shortLabel)}）</div>
          <h2>先听一遍旋律与情绪，不用急着记词</h2>
          <p class="muted">${escapeHtml(seg.desc)}</p>
          <div class="vc-mini-player">
            <button class="play-btn" data-toggle-play>${state.isPlaying ? '⏸' : '▶'}</button>
            <div class="vc-wave-bar">
              <div class="vc-wave-fill" style="width:${pct}%"></div>
            </div>
            <span class="mono muted">${formatTime(state.currentTime)}</span>
          </div>
          <div class="vc-hear-preview">
            ${seg.lines
              .map(
                (l) => `
                <div class="vc-hear-line${isLineActiveByTime(l) ? ' is-now' : ''}" data-play-line="${escapeHtml(l.id)}">
                  <div class="vc-hear-jp">${renderTokensHtml(l, state.readingAid, null, false)}</div>
                  <div class="muted">${escapeHtml(l.naturalZh)}</div>
                </div>`
              )
              .join('')}
          </div>
          <div class="vc-card-foot">
            <div class="pill-group">
              ${READING_AIDS.map((a) => `<button class="${state.readingAid === a.id ? 'is-active' : ''}" data-set-aid="${a.id}">${a.label}</button>`).join('')}
            </div>
            <button class="btn-primary" data-select-stage="understand">听完了，开始逐句拆解 →</button>
          </div>
        </div>
      `;
    } else if (state.stage === 'understand') {
      const notesHtml = (activeLine.lyricNotes || [])
        .map((n) => `<div class="note-item"><span class="note-tag">${escapeHtml(n.tag)}</span><span>${escapeHtml(n.text)}</span></div>`)
        .join('');
      const relatedExpr = seg.expressions[lineIdx % seg.expressions.length];
      innerCard = `
        <div class="vc-card vc-focus-card">
          <div class="vc-card-eyebrow">
            <span>STEP 2 · 逐句聚焦拆解（第 ${lineIdx + 1} / ${seg.lines.length} 句）</span>
            <div class="vc-eyebrow-tools">
              <button class="btn-chip" data-preset="slow-vocal">🎧 0.75x 纯人声循环</button>
              <button class="btn-chip" data-play-line="${escapeHtml(activeLine.id)}">▶ 听本句</button>
            </div>
          </div>

          <div class="vc-big-lyric">
            <div class="vc-big-tokens">${renderTokensHtml(activeLine, state.readingAid)}</div>
            <div class="vc-big-nat">${escapeHtml(activeLine.naturalZh)}</div>
            <div class="vc-big-lit"><strong>结构直译：</strong>${escapeHtml(activeLine.literalZh)}</div>
          </div>

          ${notesHtml ? `<div class="note-list">${notesHtml}</div>` : ''}
          ${renderTokenInspectorCard()}

          <div class="vc-inline-expr">
            <div class="va-sub-title">本段可迁移日常表达</div>
            ${renderExpressionsHtml({ expressions: [relatedExpr] })}
          </div>

          <div class="vc-card-foot">
            <button class="btn-ghost" data-line-step="-1" ${lineIdx === 0 ? 'disabled' : ''}>← 上一句</button>
            ${
              lineIdx < seg.lines.length - 1
                ? `<button class="btn-primary" data-line-step="1">下一句 →</button>`
                : `<button class="btn-primary" data-select-stage="recall">拆解完毕，去做轻提取 →</button>`
            }
          </div>
        </div>
      `;
    } else if (state.stage === 'recall') {
      innerCard = `
        <div class="vc-card">
          <div class="vc-card-eyebrow">STEP 3 · 轻提取自测（15–30 秒）</div>
          <h2>检验一下，不看译文能不能抓到核心词</h2>
          ${renderRecallPanelHtml(seg)}
          <div class="vc-card-foot">
            <button class="btn-ghost" data-select-stage="understand">← 回看拆解</button>
            <button class="btn-primary" data-select-stage="sing">进入跟唱验收 →</button>
          </div>
        </div>
      `;
    } else {
      innerCard = `
        <div class="vc-card">
          <div class="vc-card-eyebrow">STEP 4 · 跟唱验收与自查录音</div>
          <div class="vc-teleprompter">
            ${seg.lines
              .map(
                (l) => `
                <div class="vc-tp-line${isLineActiveByTime(l) ? ' is-now' : ''}" data-play-line="${escapeHtml(l.id)}">
                  ${renderTokensHtml(l, state.readingAid, null, false)}
                </div>`
              )
              .join('')}
          </div>
          <div class="preset-row">
            <button class="btn-chip" data-preset="warmup">① 0.75x 原唱热身</button>
            <button class="btn-chip" data-preset="guide-no-romaji">② 1.0x 微导唱 · 去罗马音</button>
            <button class="btn-chip" data-preset="inst-challenge">③ 1.0x 纯伴奏 · 零注音</button>
          </div>
          <div class="vc-mini-controls">
            <div class="pill-group">${RATES.map((r) => `<button class="${state.playbackRate === r ? 'is-active' : ''}" data-set-rate="${r}">${r}x</button>`).join('')}</div>
            <div class="pill-group">${LISTENING_MODES.map((m) => `<button class="${state.listeningMode === m.id ? 'is-active' : ''}" data-set-mode="${m.id}">${m.label}</button>`).join('')}</div>
          </div>
          ${renderSelfCheckStudioHtml(seg)}
        </div>
      `;
    }

    cardHtml = `${stepper}${innerCard}`;
  }

  return `
    <div class="vc-shell">
      <aside class="vc-rail">
        <div class="vc-rail-head">
          <div class="brand-title"><span class="brand-mark">♪</span> ${escapeHtml(RECIPE_SONG_PACK.title)}</div>
          <div class="brand-sub">${escapeHtml(RECIPE_SONG_PACK.artist)} · 已通 ${doneCount}/${RECIPE_SONG_PACK.segments.length} 段</div>
        </div>
        <div class="vc-rail-list">${railChapters}</div>
        <div class="vc-rail-foot">
          <button class="vc-rail-btn${state.viewMode === 'free' ? ' is-active' : ''}" data-set-view="${state.viewMode === 'free' ? 'guided' : 'free'}">
            ${state.viewMode === 'free' ? '↩ 返回微课卡片流' : '☰ 整曲自由歌词台'}
          </button>
          <button class="vc-rail-btn" data-open-summary>★ 单曲收获卡 (${state.collectedExprIds.size})</button>
          <div class="vc-rail-note">原型端侧模拟分轨 · 正式版为离线精分双轨</div>
        </div>
      </aside>
      <main class="vc-canvas">
        ${cardHtml}
      </main>
      ${renderTakeawayModalHtml(RECIPE_SONG_PACK.segments)}
    </div>
  `;
}
