// Floating bottom-center throwaway prototype switcher (?variant=A|B|C + Left/Right arrow keys).
import { VARIANTS, READING_AIDS, getSegment, state, setState } from './state.js';

export function mountPrototypeSwitcher(onChange) {
  const el = document.createElement('div');
  el.className = 'proto-switcher';
  el.setAttribute('aria-label', 'PROTOTYPE SWITCHER');
  document.body.appendChild(el);

  function cycle(delta) {
    const idx = VARIANTS.findIndex((v) => v.key === state.variant);
    const next = VARIANTS[(idx + delta + VARIANTS.length) % VARIANTS.length];
    const url = new URL(window.location.href);
    url.searchParams.set('variant', next.key);
    window.history.replaceState({}, '', url);
    setState({ variant: next.key, drawerOpen: false }, `切换原型方案：${next.key} · ${next.name}`);
    if (onChange) onChange();
  }

  function render() {
    const cur = VARIANTS.find((v) => v.key === state.variant) || VARIANTS[0];
    const seg = getSegment();
    const aidLabel = READING_AIDS.find((a) => a.id === state.readingAid)?.label || '';
    const stageNames = { hear: '听感', understand: '精学', recall: '提取', sing: '跟唱' };
    el.innerHTML = `
      <span class="proto-tag">PROTOTYPE</span>
      <button class="proto-arrow" data-proto-prev title="上一方案 (←)">←</button>
      <span class="proto-label">${cur.key} · ${cur.name}</span>
      <button class="proto-arrow" data-proto-next title="下一方案 (→)">→</button>
      <span class="proto-state">${seg.shortLabel} · ${stageNames[state.stage]} · ${aidLabel} · ${state.playbackRate}x</span>
    `;
  }

  el.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.closest('[data-proto-prev]')) cycle(-1);
    if (t.closest('[data-proto-next]')) cycle(1);
  });

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      cycle(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      cycle(1);
    }
  });

  render();
  return { render };
}
