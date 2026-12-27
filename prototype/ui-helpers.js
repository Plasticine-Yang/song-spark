// Atomic UI helper snippets shared across the 3 structurally different variants (no shared Layout!).
import { state, READING_AIDS, LISTENING_MODES, RATES, getSegment, getLineById, getChecklist, computeChallengeBadge, setState, emit } from './state.js';
import { audioEngine } from './audio-engine.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function isLineActiveByTime(line) {
  return state.currentTime >= line.startSec && state.currentTime < line.endSec;
}

export function renderTokensHtml(line, effectiveAid = state.readingAid, selectedKey = state.selectedTokenKey, clickable = true) {
  return line.tokens
    .map((tok, idx) => {
      const key = `${line.id}:${idx}`;
      const isSelected = selectedKey === key;
      const showFurigana = effectiveAid !== 'native' && tok.reading && tok.reading !== tok.surface && /[\u4e00-\u9faf]/.test(tok.surface);
      const showRomaji = effectiveAid === 'starter' && tok.romaji;
      const cls = `tok${tok.highlight ? ' is-highlight' : ''}${isSelected ? ' is-selected' : ''}${clickable ? ' is-clickable' : ''}`;
      const inner = showFurigana
        ? `<ruby>${escapeHtml(tok.surface)}<rt>${escapeHtml(tok.reading)}</rt></ruby>`
        : `<span>${escapeHtml(tok.surface)}</span>`;
      const romajiHtml = showRomaji ? `<span class="tok-romaji">${escapeHtml(tok.romaji)}</span>` : '';
      const dataAttrs = clickable ? `data-token-line="${escapeHtml(line.id)}" data-token-idx="${idx}"` : '';
      return `<span class="${cls}" ${dataAttrs}>${inner}${romajiHtml}</span>`;
    })
    .join('');
}

export function getSelectedTokenInfo() {
  if (!state.selectedTokenKey) return null;
  const [lineId, idxStr] = state.selectedTokenKey.split(':');
  const idx = Number(idxStr);
  const { line } = getLineById(lineId);
  if (!line || !line.tokens[idx]) return null;
  return { line, tok: line.tokens[idx], idx };
}

export function renderTokenInspectorCard() {
  const info = getSelectedTokenInfo();
  if (!info) {
    return `<div class="token-card is-empty">轻点歌词中的任意词块，查看原型、词性、变形说明与简明释义。</div>`;
  }
  const { tok } = info;
  return `
    <div class="token-card">
      <div class="token-card-head">
        <span class="token-surface">${escapeHtml(tok.surface)}</span>
        <span class="token-reading">${escapeHtml(tok.reading || tok.surface)}${tok.romaji ? ` · ${escapeHtml(tok.romaji)}` : ''}</span>
        <span class="badge badge-pos">${escapeHtml(tok.pos || '词元')}</span>
      </div>
      <div class="token-card-body">
        <div><strong>含义：</strong>${escapeHtml(tok.glossZh)}</div>
        ${tok.lemma && tok.lemma !== tok.surface ? `<div><strong>原型（辞书形）：</strong>${escapeHtml(tok.lemma)}</div>` : ''}
        ${tok.conjugation ? `<div><strong>形态变化：</strong>${escapeHtml(tok.conjugation)}</div>` : ''}
      </div>
    </div>
  `;
}

export function renderExpressionsHtml(segment) {
  return segment.expressions
    .map((expr) => {
      const collected = state.collectedExprIds.has(expr.id);
      const playing = state.ttsPlayingId === expr.id;
      return `
        <div class="expr-card">
          <div class="expr-head">
            <div>
              <div class="expr-jp">${escapeHtml(expr.jp)}</div>
              <div class="expr-sub">${escapeHtml(expr.reading)} · ${escapeHtml(expr.romaji)}</div>
            </div>
            <div class="expr-actions">
              <button class="btn-chip${playing ? ' is-active' : ''}" data-tts-id="${escapeHtml(expr.id)}" data-tts-url="${escapeHtml(expr.ttsUrl)}">${playing ? '⏹ 停止' : '🔊 口语'}</button>
              <button class="btn-chip${collected ? ' is-saved' : ''}" data-collect-expr="${escapeHtml(expr.id)}">${collected ? '★ 已收藏' : '☆ 收藏'}</button>
            </div>
          </div>
          <div class="expr-meaning">${escapeHtml(expr.meaningZh)}</div>
          <div class="expr-note">${escapeHtml(expr.usageNote)}</div>
          <div class="expr-example">
            <span class="tag-mini">日常例句</span>
            <div class="ex-jp">${escapeHtml(expr.dailyExampleJp)}</div>
            <div class="ex-zh">${escapeHtml(expr.dailyExampleZh)}</div>
          </div>
        </div>
      `;
    })
    .join('');
}

export function renderRecallPanelHtml(segment) {
  const items = segment.recallItems || [];
  if (!items.length) return `<p class="muted">本乐段暂无提取题。</p>`;
  const idx = Math.max(0, Math.min(state.recallIndex, items.length - 1));
  const item = items[idx];
  const ans = state.recallAnswers[item.id];
  const { line } = getLineById(item.lineId);

  const hintBanner =
    state.readingAid === 'starter'
      ? `<div class="soft-nudge">💡 小建议：试着切到「进阶档（去罗马音）」再做一遍，记忆更牢哦！ <button class="btn-link" data-set-aid="intermediate">切换进阶档</button></div>`
      : '';

  const modeTabs = `
    <div class="seg-mini">
      <button class="${state.recallMode === 'choice' ? 'is-active' : ''}" data-recall-mode="choice">听音点选（Choice）</button>
      <button class="${state.recallMode === 'flip' ? 'is-active' : ''}" data-recall-mode="flip">遮挡翻牌自测</button>
    </div>
  `;

  let body = '';
  if (state.recallMode === 'choice') {
    const optsHtml = item.options
      .map((opt, oi) => {
        let cls = 'quiz-opt';
        if (ans && typeof ans.chosenIdx === 'number') {
          if (opt.isCorrect) cls += ' is-correct';
          else if (ans.chosenIdx === oi) cls += ' is-wrong';
        }
        return `
          <button class="${cls}" data-recall-choose="${escapeHtml(item.id)}" data-opt-idx="${oi}" data-is-correct="${opt.isCorrect ? '1' : '0'}">
            <span class="opt-main">${escapeHtml(opt.label)}</span>
            ${state.readingAid !== 'native' ? `<span class="opt-sub">${escapeHtml(opt.reading)}</span>` : ''}
          </button>
        `;
      })
      .join('');
    body = `
      <div class="quiz-prompt">
        <div class="quiz-jp">${escapeHtml(item.promptJpWithBlank)}</div>
        <div class="quiz-zh">${escapeHtml(line.naturalZh)}</div>
        <button class="btn-chip" data-play-line="${escapeHtml(line.id)}">▶ 听这句原声</button>
      </div>
      <div class="quiz-opts">${optsHtml}</div>
      ${
        ans && typeof ans.chosenIdx === 'number'
          ? `<div class="quiz-feedback ${ans.correct ? 'is-ok' : 'is-warn'}">${ans.correct ? '✅ 抓准了！' : `再听一遍试试，正确答案是「${escapeHtml(item.targetSurface)}（${escapeHtml(item.targetReading)}）」`} — ${escapeHtml(item.targetMeaningZh)}</div>`
          : ''
      }
    `;
  } else {
    const flipped = Boolean(ans?.flipped);
    body = `
      <div class="flip-card${flipped ? ' is-flipped' : ''}" data-recall-flip="${escapeHtml(item.id)}">
        <div class="flip-label">${flipped ? '已揭晓答案（点击可收起）' : '听完这句，先在心里想出空位读音与含义，再点此翻牌'}</div>
        <div class="flip-main">${flipped ? escapeHtml(line.tokens.map((t) => t.surface).join('')) : escapeHtml(item.promptJpWithBlank)}</div>
        ${
          flipped
            ? `<div class="flip-reveal"><strong>${escapeHtml(item.targetSurface)}</strong>（${escapeHtml(item.targetReading)}）— ${escapeHtml(item.targetMeaningZh)}<br/><span class="muted">${escapeHtml(line.naturalZh)}</span></div>`
            : `<div class="flip-cta">点击翻牌核对</div>`
        }
      </div>
      <div style="margin-top:10px;"><button class="btn-chip" data-play-line="${escapeHtml(line.id)}">▶ 播放提示原声</button></div>
    `;
  }

  const nav = `
    <div class="quiz-nav">
      <button class="btn-ghost" data-recall-nav="-1" ${idx === 0 ? 'disabled' : ''}>← 上一题</button>
      <span class="muted">${idx + 1} / ${items.length}</span>
      <button class="btn-ghost" data-recall-nav="1" ${idx >= items.length - 1 ? 'disabled' : ''}>下一题 →</button>
    </div>
  `;

  return `${hintBanner}${modeTabs}${body}${nav}`;
}

export function renderSelfCheckStudioHtml(segment) {
  const activeLine = getLineById(state.activeLineId).line;
  const checklist = getChecklist(segment.id);
  const doneInfo = state.completedSegments[segment.id];
  const allChecked = checklist.every(Boolean);

  return `
    <div class="studio-box">
      <div class="studio-head">
        <strong>本地自查录音对比</strong>
        <label class="toggle-inline">
          <input type="checkbox" data-toggle-headphone ${state.headphoneMode ? 'checked' : ''} />
          已戴耳机（高保真）
        </label>
      </div>
      <div class="studio-hint">
        ${state.headphoneMode ? '已关闭回声消除/降噪以保留清晰假名辅音；若使用蓝牙耳机同时录音可能触发系统 HFP 电话音质，建议输入设备选内置麦克风。' : '外放模式：已开启回声消除（AEC）防止原曲串音。'}
      </div>
      <div class="studio-actions">
        ${
          state.isRecording
            ? `<button class="btn-rec is-recording" data-rec-stop>⏹ 停止录音</button>`
            : `
              <button class="btn-rec" data-rec-line="${escapeHtml(activeLine.id)}">● 录当前句</button>
              <button class="btn-secondary" data-rec-seg="${escapeHtml(segment.id)}">● 录本乐段</button>
            `
        }
      </div>
      ${state.recordingError ? `<div class="quiz-feedback is-warn">${escapeHtml(state.recordingError)}</div>` : ''}
      ${
        state.hasRecording
          ? `
          <div class="rec-compare">
            <div class="rec-compare-btns">
              <button class="btn-chip" data-play-rec-orig>原声参考</button>
              <button class="btn-chip${state.recordingPlaying === 'self' ? ' is-active' : ''}" data-play-rec-self>我的录音 (${state.recordingDuration.toFixed(1)}s)</button>
              <button class="btn-chip${state.recordingPlaying === 'compare' ? ' is-active' : ''}" data-play-rec-compare>对比叠听</button>
            </div>
            <div class="offset-row">
              <span>录音偏移微调</span>
              <input type="range" min="-500" max="500" step="25" value="${state.recordingOffsetMs}" data-rec-offset />
              <span class="mono">${state.recordingOffsetMs >= 0 ? '+' : ''}${state.recordingOffsetMs} ms</span>
            </div>
          </div>
          `
          : ''
      }
    </div>

    <div class="checklist-box">
      <div class="checklist-head">
        <strong>本乐段毕业自检清单</strong>
        ${doneInfo ? `<span class="badge badge-done">✓ ${escapeHtml(doneInfo.badge)}</span>` : `<span class="muted">无打分 · 低焦虑验收</span>`}
      </div>
      <label class="check-item"><input type="checkbox" data-check-idx="0" ${checklist[0] ? 'checked' : ''} /> 能不看直译，大致听懂本乐段意思</label>
      <label class="check-item"><input type="checkbox" data-check-idx="1" ${checklist[1] ? 'checked' : ''} /> 已尝试降一档注音，或切至「微导唱 / 纯伴奏」跟唱一遍</label>
      <label class="check-item"><input type="checkbox" data-check-idx="2" ${checklist[2] ? 'checked' : ''} /> （可选）录过自查录音并对比回放，确认节奏与咬字</label>
      <div class="checklist-foot">
        <button class="btn-primary" data-complete-seg="${escapeHtml(segment.id)}">${doneInfo ? '更新通关徽标' : allChecked ? '🎉 点亮本乐段通关' : '完成本乐段验收'}</button>
        <button class="btn-ghost" data-open-summary>查看单曲收获卡</button>
      </div>
    </div>
  `;
}

export function renderTransportInnerHtml() {
  const pct = state.duration > 0 ? Math.min(100, (state.currentTime / state.duration) * 100) : 0;
  return `
    <div class="transport-left">
      <button class="play-btn" data-toggle-play title="播放/暂停 (Space)">${state.isPlaying ? '⏸' : '▶'}</button>
      <div class="time-readout mono">${formatTime(state.currentTime)} / ${formatTime(state.duration)}</div>
      <input class="scrub-bar" type="range" min="0" max="${state.duration || 221.5}" step="0.1" value="${state.currentTime}" style="--pct:${pct}%" data-scrub />
    </div>
    <div class="transport-mid">
      <div class="pill-group" title="变速不变调">
        ${RATES.map((r) => `<button class="${state.playbackRate === r ? 'is-active' : ''}" data-set-rate="${r}">${r}x</button>`).join('')}
      </div>
      <div class="pill-group" title="监听模式（原型端侧模拟分轨）">
        ${LISTENING_MODES.map((m) => `<button class="${state.listeningMode === m.id ? 'is-active' : ''}" data-set-mode="${m.id}">${m.label}</button>`).join('')}
      </div>
    </div>
    <div class="transport-right">
      <div class="pill-group" title="循环模式">
        <button class="${state.loopMode === 'none' ? 'is-active' : ''}" data-set-loop="none">顺序</button>
        <button class="${state.loopMode === 'line' ? 'is-active' : ''}" data-set-loop="line">单句</button>
        <button class="${state.loopMode === 'segment' ? 'is-active' : ''}" data-set-loop="segment">乐段</button>
      </div>
    </div>
  `;
}

export function renderTakeawayModalHtml(segments) {
  if (!state.modalSummaryOpen) return '';
  const allExprs = segments.flatMap((s) => s.expressions);
  const saved = allExprs.filter((e) => state.collectedExprIds.has(e.id));
  const doneCount = Object.keys(state.completedSegments).length;
  return `
    <div class="modal-backdrop" data-close-summary>
      <div class="modal-card" onclick="event.stopPropagation()">
        <div class="modal-head">
          <div>
            <h3>单曲收获卡 · RECIPE（レシピ）</h3>
            <p class="muted">已通关 ${doneCount} / ${segments.length} 个乐段 · 已收藏 ${saved.length} 个可迁移表达</p>
          </div>
          <button class="btn-ghost" data-close-summary>关闭</button>
        </div>
        <div class="modal-body">
          <h4>已收藏的可迁移表达</h4>
          ${
            saved.length
              ? saved.map((e) => `<div class="summary-row"><strong>${escapeHtml(e.jp)}</strong><span>${escapeHtml(e.meaningZh)}</span><span class="muted">${escapeHtml(e.dailyExampleJp)}</span></div>`).join('')
              : `<p class="muted">还没有收藏表达——在「精学拆解」中点击 ☆ 收藏，学完就能带走！</p>`
          }
          <h4 style="margin-top:16px;">各乐段进度</h4>
          <div class="summary-segs">
            ${segments
              .map((s) => {
                const d = state.completedSegments[s.id];
                return `<span class="badge${d ? ' badge-done' : ''}">${escapeHtml(s.shortLabel)}${d ? ` · ${escapeHtml(d.badge)}` : ' · 未验收'}</span>`;
              })
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

// Unified delegated event handler attached once to #app root
export function bindAppEvents(root, songPack) {
  root.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;

    const btn = (sel) => t.closest(sel);

    if (btn('[data-toggle-play]')) {
      audioEngine.togglePlay();
      return;
    }

    const viewBtn = btn('[data-set-view]');
    if (viewBtn) {
      const viewMode = viewBtn.getAttribute('data-set-view');
      setState({ viewMode }, viewMode === 'free' ? '已切至整曲自由歌词台' : '已切回引导微闭环');
      return;
    }

    const segBtn = btn('[data-select-seg]');
    if (segBtn) {
      const segId = segBtn.getAttribute('data-select-seg');
      const seg = getSegment(segId);
      setState(
        {
          segmentId: seg.id,
          activeLineId: seg.lines[0].id,
          selectedTokenKey: null,
          recallIndex: 0,
          viewMode: 'guided',
        },
        `进入乐段「${seg.title}」`
      );
      audioEngine.seek(seg.startSec);
      if (state.loopMode === 'segment') audioEngine.setRange(seg.startSec, seg.endSec, true);
      return;
    }

    const stageBtn = btn('[data-select-stage]');
    if (stageBtn) {
      const stage = stageBtn.getAttribute('data-select-stage');
      const seg = getSegment();
      const extra = {};
      if (stage === 'recall') extra.drawerTab = 'recall';
      if (stage === 'sing') extra.drawerTab = 'sing';
      if (stage === 'understand') extra.drawerTab = 'breakdown';
      setState({ stage, ...extra }, `切换至阶段「${stage}」`);
      if (stage === 'hear') {
        audioEngine.setRange(seg.startSec, seg.endSec, state.loopMode === 'segment');
      }
      return;
    }

    const aidBtn = btn('[data-set-aid]');
    if (aidBtn) {
      const readingAid = aidBtn.getAttribute('data-set-aid');
      const label = READING_AIDS.find((a) => a.id === readingAid)?.label || readingAid;
      setState({ readingAid, peekedLineId: null }, `注音档位：${label}`);
      return;
    }

    const transBtn = btn('[data-set-trans]');
    if (transBtn) {
      const translationMode = transBtn.getAttribute('data-set-trans');
      setState({ translationMode }, `译文显示：${translationMode === 'hidden' ? '隐藏' : translationMode === 'literal' ? '结构直译' : '自然意译'}`);
      return;
    }

    const rateBtn = btn('[data-set-rate]');
    if (rateBtn) {
      audioEngine.setRate(Number(rateBtn.getAttribute('data-set-rate')));
      return;
    }

    const modeBtn = btn('[data-set-mode]');
    if (modeBtn) {
      audioEngine.setListeningMode(modeBtn.getAttribute('data-set-mode'));
      return;
    }

    const loopBtn = btn('[data-set-loop]');
    if (loopBtn) {
      const loopMode = loopBtn.getAttribute('data-set-loop');
      const seg = getSegment();
      const { line } = getLineById(state.activeLineId);
      if (loopMode === 'line') audioEngine.setRange(line.startSec, line.endSec, true);
      else if (loopMode === 'segment') audioEngine.setRange(seg.startSec, seg.endSec, true);
      else audioEngine.clearRange();
      setState({ loopMode }, `循环模式：${loopMode === 'line' ? '单句循环' : loopMode === 'segment' ? '乐段循环' : '顺序播放'}`);
      return;
    }

    const tokEl = btn('[data-token-line]');
    if (tokEl) {
      e.stopPropagation();
      const lineId = tokEl.getAttribute('data-token-line');
      const idx = tokEl.getAttribute('data-token-idx');
      const { line, segment } = getLineById(lineId);
      setState(
        {
          activeLineId: lineId,
          segmentId: segment.id,
          selectedTokenKey: `${lineId}:${idx}`,
          drawerTab: 'breakdown',
        },
        `查看词元详解：${line.tokens[Number(idx)]?.surface || ''}`
      );
      return;
    }

    const peekBtn = btn('[data-peek-line]');
    if (peekBtn) {
      e.stopPropagation();
      const lineId = peekBtn.getAttribute('data-peek-line');
      setState({ peekedLineId: state.peekedLineId === lineId ? null : lineId }, '临时偷看本句注音/译文');
      return;
    }

    const playLineBtn = btn('[data-play-line]');
    if (playLineBtn) {
      e.stopPropagation();
      const lineId = playLineBtn.getAttribute('data-play-line');
      const { line, segment } = getLineById(lineId);
      setState({ activeLineId: lineId, segmentId: segment.id });
      audioEngine.playRange(line.startSec, line.endSec, state.loopMode === 'line', `播放乐句：${line.naturalZh}`);
      return;
    }

    const focusLineBtn = btn('[data-focus-line]');
    if (focusLineBtn) {
      const lineId = focusLineBtn.getAttribute('data-focus-line');
      const { line, segment } = getLineById(lineId);
      const isSame = state.activeLineId === lineId;
      setState({
        activeLineId: lineId,
        segmentId: segment.id,
        peekedLineId: state.readingAid !== 'starter' || state.translationMode === 'hidden' ? (isSame && state.peekedLineId === lineId ? null : lineId) : null,
      });
      audioEngine.playRange(line.startSec, line.endSec, state.loopMode === 'line', `定位并播放：${line.naturalZh}`);
      return;
    }

    const navLineBtn = btn('[data-line-step]');
    if (navLineBtn) {
      const delta = Number(navLineBtn.getAttribute('data-line-step'));
      const seg = getSegment();
      const curIdx = seg.lines.findIndex((l) => l.id === state.activeLineId);
      const nextIdx = Math.max(0, Math.min(seg.lines.length - 1, curIdx + delta));
      const nextLine = seg.lines[nextIdx];
      setState({ activeLineId: nextLine.id, selectedTokenKey: null });
      audioEngine.playRange(nextLine.startSec, nextLine.endSec, state.loopMode === 'line', `切换至第 ${nextIdx + 1} 句`);
      return;
    }

    const quickPreset = btn('[data-preset]');
    if (quickPreset) {
      const kind = quickPreset.getAttribute('data-preset');
      const seg = getSegment();
      if (kind === 'slow-vocal') {
        audioEngine.setListeningMode('vocal');
        audioEngine.setRate(0.75);
        const { line } = getLineById(state.activeLineId);
        audioEngine.playRange(line.startSec, line.endSec, true, '开启 0.75x 纯人声单句循环听咬字');
        setState({ loopMode: 'line' });
      } else if (kind === 'warmup') {
        audioEngine.setListeningMode('full');
        audioEngine.setRate(0.75);
        setState({ readingAid: 'starter', loopMode: 'segment' }, '热身预设：0.75x 原唱 + 起步档');
        audioEngine.playRange(seg.startSec, seg.endSec, true);
      } else if (kind === 'guide-no-romaji') {
        audioEngine.setListeningMode('guide');
        audioEngine.setRate(1.0);
        setState({ readingAid: 'intermediate', loopMode: 'segment' }, '进阶预设：1.0x 微导唱 + 去罗马音');
        audioEngine.playRange(seg.startSec, seg.endSec, true);
      } else if (kind === 'inst-challenge') {
        audioEngine.setListeningMode('inst');
        audioEngine.setRate(1.0);
        setState({ readingAid: 'native', loopMode: 'segment' }, '挑战预设：1.0x 纯伴奏 + 零注音');
        audioEngine.playRange(seg.startSec, seg.endSec, true);
      }
      return;
    }

    const ttsBtn = btn('[data-tts-id]');
    if (ttsBtn) {
      audioEngine.playTts(ttsBtn.getAttribute('data-tts-id'), ttsBtn.getAttribute('data-tts-url'));
      return;
    }

    const collectBtn = btn('[data-collect-expr]');
    if (collectBtn) {
      const id = collectBtn.getAttribute('data-collect-expr');
      if (state.collectedExprIds.has(id)) {
        state.collectedExprIds.delete(id);
        emit('已取消收藏');
      } else {
        state.collectedExprIds.add(id);
        emit(`已收藏表达（共 ${state.collectedExprIds.size} 条）`);
      }
      return;
    }

    const recallModeBtn = btn('[data-recall-mode]');
    if (recallModeBtn) {
      setState({ recallMode: recallModeBtn.getAttribute('data-recall-mode') }, '切换轻提取题型');
      return;
    }

    const chooseBtn = btn('[data-recall-choose]');
    if (chooseBtn) {
      const itemId = chooseBtn.getAttribute('data-recall-choose');
      const optIdx = Number(chooseBtn.getAttribute('data-opt-idx'));
      const correct = chooseBtn.getAttribute('data-is-correct') === '1';
      state.recallAnswers[itemId] = { chosenIdx: optIdx, correct };
      emit(correct ? '主动提取回答正确！' : '已标记错误，可再听原声复核');
      return;
    }

    const flipBtn = btn('[data-recall-flip]');
    if (flipBtn) {
      const itemId = flipBtn.getAttribute('data-recall-flip');
      const prev = Boolean(state.recallAnswers[itemId]?.flipped);
      state.recallAnswers[itemId] = { flipped: !prev };
      emit(!prev ? '翻牌核对答案' : '收起卡片重新自测');
      return;
    }

    const rNav = btn('[data-recall-nav]');
    if (rNav) {
      const seg = getSegment();
      const next = Math.max(0, Math.min((seg.recallItems?.length || 1) - 1, state.recallIndex + Number(rNav.getAttribute('data-recall-nav'))));
      setState({ recallIndex: next });
      return;
    }

    const recLineBtn = btn('[data-rec-line]');
    if (recLineBtn) {
      const { line } = getLineById(recLineBtn.getAttribute('data-rec-line'));
      audioEngine.startRecording(line.startSec, line.endSec, true, line.id);
      return;
    }

    const recSegBtn = btn('[data-rec-seg]');
    if (recSegBtn) {
      const seg = getSegment(recSegBtn.getAttribute('data-rec-seg'));
      audioEngine.startRecording(seg.startSec, seg.endSec, true, null);
      return;
    }

    if (btn('[data-rec-stop]')) {
      audioEngine.stopRecording();
      return;
    }

    if (btn('[data-play-rec-orig]')) {
      const seg = getSegment();
      const targetLine = state.recordingForLineId ? getLineById(state.recordingForLineId).line : null;
      audioEngine.playRange(
        targetLine ? targetLine.startSec : seg.startSec,
        targetLine ? targetLine.endSec : seg.endSec,
        false,
        '回放原声参考片段'
      );
      return;
    }

    if (btn('[data-play-rec-self]')) {
      audioEngine.playSelfRecording(false);
      return;
    }

    if (btn('[data-play-rec-compare]')) {
      const seg = getSegment();
      const targetLine = state.recordingForLineId ? getLineById(state.recordingForLineId).line : null;
      audioEngine.playSelfRecording(true, targetLine ? targetLine.endSec : seg.endSec);
      return;
    }

    const completeBtn = btn('[data-complete-seg]');
    if (completeBtn) {
      const segId = completeBtn.getAttribute('data-complete-seg');
      const seg = getSegment(segId);
      const badge = computeChallengeBadge();
      state.completedSegments[segId] = { badge };
      emit(`🎉 「${seg.shortLabel}」通关：${badge}`);
      return;
    }

    if (btn('[data-open-summary]')) {
      setState({ modalSummaryOpen: true });
      return;
    }

    if (btn('[data-close-summary]')) {
      setState({ modalSummaryOpen: false });
      return;
    }

    const drawerBtn = btn('[data-open-drawer]');
    if (drawerBtn) {
      const tab = drawerBtn.getAttribute('data-open-drawer');
      setState({ drawerOpen: true, drawerTab: tab });
      return;
    }

    if (btn('[data-close-drawer]')) {
      setState({ drawerOpen: false });
      return;
    }

    const drawerTabBtn = btn('[data-drawer-tab]');
    if (drawerTabBtn) {
      setState({ drawerTab: drawerTabBtn.getAttribute('data-drawer-tab') });
      return;
    }
  });

  root.addEventListener('input', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement)) return;
    if (t.matches('[data-scrub]')) {
      audioEngine.seek(Number(t.value));
    } else if (t.matches('[data-rec-offset]')) {
      state.recordingOffsetMs = Number(t.value);
      emit(`录音偏移微调为 ${state.recordingOffsetMs >= 0 ? '+' : ''}${state.recordingOffsetMs} ms`);
    }
  });

  root.addEventListener('change', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement)) return;
    if (t.matches('[data-toggle-headphone]')) {
      state.headphoneMode = t.checked;
      emit(t.checked ? '已开启「已戴耳机」高保真录音模式' : '已切换「外放」回声消除录音模式');
    } else if (t.matches('[data-check-idx]')) {
      const idx = Number(t.getAttribute('data-check-idx'));
      const list = getChecklist();
      list[idx] = t.checked;
      emit('更新自检清单');
    }
  });

  // Space to play/pause when not typing
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;
    if (e.code === 'Space') {
      e.preventDefault();
      audioEngine.togglePlay();
    }
  });
}
