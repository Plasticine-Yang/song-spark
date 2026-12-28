import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconChevronDown,
  IconChevronUp,
  IconPause,
  IconPlay,
  IconSliders,
} from '../../components/Icons';
import type {
  AudioLoadProgress,
  DualStemAudioEngine,
  EngineSnapshot,
} from '../../audio/DualStemAudioEngine';
import { getAudioEngine } from '../../audio/engineInstance';
import { LISTENING_MODES, SPEED_PRESETS } from '../../audio/gainMap';
import { formatTimeSec, LOOP_MODES } from '../../audio/loopMath';
import { createSyntheticDualStemWavBuffers } from '../../audio/syntheticWav';
import { getDefaultSegment } from '../../domain/segments';
import type { LoopMode, LyricLineV1, SegmentV1, SongPackV1 } from '../../domain/types';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useAppStore } from '../../store/useAppStore';

export interface GlobalPlayerBarProps {
  pack: SongPackV1;
  engine?: DualStemAudioEngine;
}

interface PlayerProgressProps {
  engine: DualStemAudioEngine;
  durationSec: number;
  compact?: boolean;
}

/**
 * High-frequency playback progress bar isolated via DOM refs so frame updates
 * never trigger React re-renders in GlobalPlayerBar or StudyWorkbench.
 */
const PlayerProgress = memo(function PlayerProgress({
  engine,
  durationSec,
  compact = false,
}: PlayerProgressProps) {
  const rangeRef = useRef<HTMLInputElement | null>(null);
  const currentTimeRef = useRef<HTMLSpanElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    const clearDragging = () => {
      isDraggingRef.current = false;
    };
    window.addEventListener('blur', clearDragging);
    return () => {
      window.removeEventListener('blur', clearDragging);
    };
  }, []);

  useEffect(() => {
    const applyTime = (timeSec: number) => {
      if (isDraggingRef.current) {
        return;
      }
      const safeDuration = durationSec > 0 ? durationSec : 0;
      const clamped = safeDuration > 0 ? Math.max(0, Math.min(safeDuration, timeSec)) : 0;
      const ratio = safeDuration > 0 ? clamped / safeDuration : 0;
      if (currentTimeRef.current) {
        currentTimeRef.current.textContent = formatTimeSec(clamped);
      }
      if (rangeRef.current) {
        rangeRef.current.value = clamped.toFixed(2);
      }
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (thumbRef.current) {
        thumbRef.current.style.left = `${ratio * 100}%`;
      }
    };

    applyTime(engine.getCurrentTime());
    return engine.subscribeTime(applyTime);
  }, [engine, durationSec]);

  const safeMax = durationSec > 0 ? durationSec : 1;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <span
        ref={currentTimeRef}
        data-testid="player-current-time"
        className="octo-nums w-9 shrink-0 text-right text-[11px] font-semibold text-[var(--pd-color-coral)] sm:w-10 sm:text-xs"
      >
        0:00
      </span>
      <div
        className={`octo-scrubber relative flex flex-1 items-center ${compact ? 'h-6' : 'h-8'}`}
      >
        <div className="octo-scrubber-track pointer-events-none relative h-1.5 w-full rounded-full bg-[var(--pd-color-accent-ink)]/18">
          <div className="h-full w-full overflow-hidden rounded-full">
            <div
              ref={fillRef}
              className="h-full w-full origin-left rounded-full bg-[var(--pd-color-coral)]"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
          <span
            ref={thumbRef}
            data-testid="player-progress-thumb"
            aria-hidden="true"
            className="octo-scrubber-thumb pointer-events-none absolute top-1/2 left-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--pd-color-coral)] bg-[var(--pd-color-surface-raised)] shadow-[var(--octo-shadow-pill)]"
          />
        </div>
        <input
          ref={rangeRef}
          type="range"
          aria-label="播放进度"
          min={0}
          max={safeMax}
          step={0.05}
          defaultValue={0}
          disabled={durationSec <= 0}
          onPointerDown={() => {
            isDraggingRef.current = true;
          }}
          onPointerUp={(e) => {
            isDraggingRef.current = false;
            engine.seek(Number(e.currentTarget.value));
          }}
          onPointerCancel={() => {
            isDraggingRef.current = false;
          }}
          onLostPointerCapture={() => {
            isDraggingRef.current = false;
          }}
          onChange={(e) => {
            const val = Number(e.target.value);
            const ratio = durationSec > 0 ? Math.max(0, Math.min(1, val / durationSec)) : 0;
            if (currentTimeRef.current) {
              currentTimeRef.current.textContent = formatTimeSec(val);
            }
            if (fillRef.current) {
              fillRef.current.style.transform = `scaleX(${ratio})`;
            }
            if (thumbRef.current) {
              thumbRef.current.style.left = `${ratio * 100}%`;
            }
            if (!isDraggingRef.current) {
              engine.seek(val);
            }
          }}
          className="octo-range-overlay appearance-none absolute inset-0 h-full w-full opacity-0 disabled:cursor-not-allowed"
        />
      </div>
      <span className="octo-nums w-9 shrink-0 text-[11px] text-[var(--pd-color-accent-ink)]/70 sm:w-10 sm:text-xs">
        {formatTimeSec(durationSec)}
      </span>
    </div>
  );
});

function findActiveSegment(pack: SongPackV1, activeSegmentId: string | null): SegmentV1 {
  return pack.segments.find((s) => s.id === activeSegmentId) ?? getDefaultSegment(pack);
}

function findActiveLine(segment: SegmentV1, activeLineId: string | null): LyricLineV1 | undefined {
  return segment.lines.find((l) => l.id === activeLineId) ?? segment.lines[0];
}

function formatPresetSpeed(rate: number): string {
  return rate === 1 ? '1.0x' : `${rate}x`;
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const RING_RADIUS = 20;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface LoadingProgressTrackProps {
  loadProgress: AudioLoadProgress | null;
  pendingPlay: boolean;
}

function LoadingProgressTrack({ loadProgress, pendingPlay }: LoadingProgressTrackProps) {
  const phase = loadProgress?.phase ?? 'initializing';
  const loadedBytes = loadProgress?.loadedBytes ?? 0;
  const totalBytes = loadProgress?.totalBytes ?? null;
  const ratio =
    phase === 'downloading' && loadProgress?.ratio !== null && loadProgress?.ratio !== undefined
      ? Math.max(0, Math.min(1, loadProgress.ratio))
      : null;
  const percent = ratio !== null ? Math.round(ratio * 100) : null;

  let statusText = '正在准备双轨音频…';
  let phaseReadout = '准备中';

  if (phase === 'downloading') {
    if (totalBytes !== null && totalBytes > 0 && percent !== null) {
      statusText = `正在加载双轨音频 · ${formatMegabytes(loadedBytes)} / ${formatMegabytes(totalBytes)}`;
      phaseReadout = `${percent}%`;
    } else if (loadedBytes > 0) {
      statusText = `正在加载双轨音频 · ${formatMegabytes(loadedBytes)}`;
      phaseReadout = '下载中';
    } else {
      statusText = '正在加载双轨音频…';
      phaseReadout = '连接中';
    }
  } else if (phase === 'decoding') {
    statusText = loadProgress?.fromCache
      ? '已从本地缓存读取，正在解码…'
      : '正在解码双轨音频…';
    phaseReadout = '解码中';
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="player-loading-status"
      className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-0.5"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="min-w-0 truncate font-medium text-[var(--pd-color-accent-ink)]">
          {statusText}
          {pendingPlay && (
            <span className="ml-1.5 font-semibold text-[var(--pd-color-coral)]">
              · 就绪后自动播放
            </span>
          )}
        </span>
        <span className="octo-nums shrink-0 font-semibold text-[var(--pd-color-coral)]">
          {phaseReadout}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="音频加载进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pd-color-accent-ink)]/18"
      >
        {ratio !== null ? (
          <div
            className="octo-progress-fill h-full w-full rounded-full bg-[var(--pd-color-coral)]"
            style={{ transform: `scaleX(${Math.max(0.03, ratio)})` }}
          />
        ) : (
          <div className="octo-load-bar h-full w-2/5 rounded-full bg-[var(--pd-color-coral)]" />
        )}
      </div>
    </div>
  );
}

export function GlobalPlayerBar({ pack, engine: engineProp }: GlobalPlayerBarProps) {
  const engine = useMemo(() => engineProp ?? getAudioEngine(), [engineProp]);
  const isWidePlayer = useMediaQuery('(min-width: 640px)', true);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() => engine.getSnapshot());
  const [abDraft, setAbDraft] = useState<{ a: number; b: number }>({
    a: 0,
    b: pack.durationSec > 0 ? Math.min(pack.durationSec, 10) : 10,
  });

  const activeSegmentId = useAppStore((s) => s.activeSegmentId);
  const activeLineId = useAppStore((s) => s.activeLineId);

  useEffect(() => {
    if (isWidePlayer && mobileExpanded) {
      setMobileExpanded(false);
    }
  }, [isWidePlayer, mobileExpanded]);

  useEffect(() => {
    setSnapshot(engine.getSnapshot());
    return engine.subscribeState(setSnapshot);
  }, [engine]);

  useEffect(() => {
    void engine.loadSong(pack);
    return () => {
      engine.unload();
    };
  }, [engine, pack]);

  const activeSegment = findActiveSegment(pack, activeSegmentId);
  const activeLine = findActiveLine(activeSegment, activeLineId);
  const displayDuration = snapshot.durationSec > 0 ? snapshot.durationSec : pack.durationSec;

  // Keep line / segment loop bounds synchronized when the learner switches lines or segments
  useEffect(() => {
    if (snapshot.loop.mode === 'segment') {
      if (
        snapshot.loop.startSec !== activeSegment.startSec ||
        snapshot.loop.endSec !== activeSegment.endSec
      ) {
        engine.setLoop({
          mode: 'segment',
          startSec: activeSegment.startSec,
          endSec: activeSegment.endSec,
        });
      }
    } else if (snapshot.loop.mode === 'line' && activeLine) {
      if (
        snapshot.loop.startSec !== activeLine.startSec ||
        snapshot.loop.endSec !== activeLine.endSec
      ) {
        engine.setLoop({
          mode: 'line',
          startSec: activeLine.startSec,
          endSec: activeLine.endSec,
        });
      }
    }
  }, [engine, snapshot.loop.mode, snapshot.loop.startSec, snapshot.loop.endSec, activeSegment, activeLine]);

  const handleSelectLoop = (mode: LoopMode) => {
    if (mode === 'sequence') {
      engine.setLoop({ mode: 'sequence' });
    } else if (mode === 'segment') {
      engine.setLoop({
        mode: 'segment',
        startSec: activeSegment.startSec,
        endSec: activeSegment.endSec,
      });
    } else if (mode === 'line') {
      const target = activeLine;
      engine.setLoop({
        mode: 'line',
        startSec: target?.startSec ?? activeSegment.startSec,
        endSec: target?.endSec ?? activeSegment.endSec,
      });
    } else {
      const start = activeSegment.startSec;
      const end = Math.max(start + 1, Math.min(displayDuration, activeSegment.endSec));
      setAbDraft({ a: start, b: end });
      engine.setLoop({ mode: 'ab', startSec: start, endSec: end });
    }
  };

  const handleSetA = () => {
    const a = engine.getCurrentTime();
    const b = abDraft.b > a + 0.5 ? abDraft.b : Math.min(displayDuration, a + 4);
    setAbDraft({ a, b });
    engine.setLoop({ mode: 'ab', startSec: a, endSec: b });
  };

  const handleSetB = () => {
    const b = engine.getCurrentTime();
    const a = abDraft.a < b - 0.5 ? abDraft.a : Math.max(0, b - 4);
    setAbDraft({ a, b });
    engine.setLoop({ mode: 'ab', startSec: a, endSec: b });
  };

  const handleLoadSyntheticDemo = async () => {
    const demoDuration = Math.max(10, Math.min(pack.durationSec || 30, 30));
    const { vocal, inst } = createSyntheticDualStemWavBuffers({
      durationSec: demoDuration,
      sampleRate: 8000,
    });
    await engine.loadFromBuffers(pack.id, vocal, inst);
  };

  const activeModeLabel =
    LISTENING_MODES.find((m) => m.id === snapshot.listeningMode)?.label ?? '原唱';
  const activeLoopLabel =
    LOOP_MODES.find((m) => m.id === snapshot.loop.mode)?.shortLabel ?? '顺序';

  const renderPlayButton = (compactSize: boolean) => {
    const sizeClass = compactSize ? 'h-10 w-10' : 'h-11 w-11';
    if (snapshot.status === 'loading') {
      const lp = snapshot.loadProgress;
      const determinateRatio =
        lp?.phase === 'downloading' && lp.ratio !== null
          ? Math.max(0, Math.min(1, lp.ratio))
          : null;
      const loadingPercent =
        determinateRatio !== null ? Math.round(determinateRatio * 100) : null;
      const loadingLabel = snapshot.pendingPlay
        ? '音频加载中，已预约就绪后自动播放，点击取消'
        : loadingPercent !== null
          ? `音频加载中 ${loadingPercent}%，点击预约就绪后自动播放`
          : '音频加载中，点击预约就绪后自动播放';
      return (
        <button
          type="button"
          aria-busy="true"
          aria-label={loadingLabel}
          onClick={() => void engine.togglePlay()}
          className={`octo-press relative flex ${sizeClass} shrink-0 items-center justify-center rounded-full ${
            snapshot.pendingPlay
              ? 'bg-[var(--pd-color-coral)]/18 text-[var(--pd-color-coral)]'
              : 'bg-[var(--pd-color-accent-ink)]/12 text-[var(--pd-color-accent-ink)]'
          }`}
        >
          <svg
            viewBox="0 0 44 44"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle
              cx="22"
              cy="22"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--pd-color-accent-ink)"
              strokeOpacity="0.18"
              strokeWidth="2.5"
            />
            {determinateRatio !== null ? (
              <circle
                cx="22"
                cy="22"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--pd-color-coral)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - determinateRatio)}
                transform="rotate(-90 22 22)"
                className="octo-ring-progress"
              />
            ) : (
              <circle
                cx="22"
                cy="22"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--pd-color-coral)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="34 92"
                className="octo-ring-spin"
              />
            )}
          </svg>
          <IconPlay
            className={`h-3.5 w-3.5 translate-x-px ${snapshot.pendingPlay ? '' : 'opacity-85'}`}
          />
        </button>
      );
    }

    return (
      <button
        type="button"
        aria-label={snapshot.isPlaying ? '暂停' : '播放'}
        onClick={() => void engine.togglePlay()}
        disabled={snapshot.status === 'error'}
        className={`octo-press flex ${sizeClass} shrink-0 items-center justify-center rounded-full shadow-[var(--octo-shadow-pill)] disabled:cursor-not-allowed disabled:opacity-45 ${
          snapshot.isPlaying
            ? 'bg-[var(--pd-color-coral)] text-[var(--pd-color-navy)]'
            : 'bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-navy)]'
        }`}
      >
        {snapshot.isPlaying ? (
          <IconPause className="h-4 w-4" />
        ) : (
          <IconPlay className="h-4 w-4 translate-x-px" />
        )}
      </button>
    );
  };

  const renderListeningModes = (compactMobile: boolean) => (
    <div
      role="group"
      aria-label="监听模式"
      className={`flex items-center gap-1 rounded-full bg-[var(--pd-color-accent-ink)]/10 p-1 ${
        compactMobile ? 'grid grid-cols-4' : 'shrink-0'
      }`}
    >
      {LISTENING_MODES.map((mode) => {
        const active = snapshot.listeningMode === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            aria-pressed={active}
            onClick={() => engine.setListeningMode(mode.id)}
            disabled={snapshot.status === 'degraded'}
            className={`octo-press min-h-9 rounded-full px-3 text-xs font-semibold whitespace-nowrap sm:min-h-8 ${
              active
                ? 'bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink)] shadow-[var(--octo-shadow-pill)]'
                : 'text-[var(--pd-color-accent-ink)]/78 hover:text-[var(--pd-color-accent-ink)]'
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );

  const renderSpeedControls = () => (
    <div role="group" aria-label="播放倍速" className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-[var(--pd-color-accent-ink)]/65">倍速</span>
      {SPEED_PRESETS.map((rate) => {
        const active = Math.abs(snapshot.playbackRate - rate) < 0.001;
        return (
          <button
            key={rate}
            type="button"
            aria-pressed={active}
            onClick={() => engine.setPlaybackRate(rate)}
            className={`octo-press octo-nums min-h-9 rounded-full px-2.5 text-xs font-semibold sm:min-h-7 ${
              active
                ? 'bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]'
                : 'bg-[var(--pd-color-accent-ink)]/8 text-[var(--pd-color-accent-ink)]/80 hover:bg-[var(--pd-color-accent-ink)]/16 hover:text-[var(--pd-color-accent-ink)]'
            }`}
          >
            {formatPresetSpeed(rate)}
          </button>
        );
      })}
    </div>
  );

  const renderLoopControls = () => (
    <div className="flex flex-wrap items-center gap-1.5">
      <div role="group" aria-label="循环模式" className="flex flex-wrap items-center gap-1">
        <span className="mr-1 text-[var(--pd-color-accent-ink)]/65">循环</span>
        {LOOP_MODES.map((mode) => {
          const active = snapshot.loop.mode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleSelectLoop(mode.id)}
              className={`octo-press min-h-9 rounded-full px-3 text-xs font-semibold sm:min-h-7 ${
                active
                  ? 'bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink)]'
                  : 'bg-[var(--pd-color-accent-ink)]/8 text-[var(--pd-color-accent-ink)]/80 hover:bg-[var(--pd-color-accent-ink)]/16 hover:text-[var(--pd-color-accent-ink)]'
              }`}
            >
              {mode.shortLabel}
            </button>
          );
        })}
      </div>

      {snapshot.loop.mode === 'ab' && (
        <div className="octo-nums flex items-center gap-1 text-[11px] text-[var(--pd-color-accent-ink)]/85">
          <button
            type="button"
            onClick={handleSetA}
            className="octo-press min-h-8 rounded-full bg-[var(--pd-color-accent-ink)]/14 px-2.5 py-1 font-semibold hover:bg-[var(--pd-color-accent-ink)]/24"
          >
            设A {formatTimeSec(snapshot.loop.startSec ?? abDraft.a)}
          </button>
          <span>–</span>
          <button
            type="button"
            onClick={handleSetB}
            className="octo-press min-h-8 rounded-full bg-[var(--pd-color-accent-ink)]/14 px-2.5 py-1 font-semibold hover:bg-[var(--pd-color-accent-ink)]/24"
          >
            设B {formatTimeSec(snapshot.loop.endSec ?? abDraft.b)}
          </button>
        </div>
      )}
    </div>
  );

  const renderAlerts = () => (
    <>
      {snapshot.status === 'degraded' && snapshot.degradedReason && (
        <div
          role="status"
          className="rounded-[var(--pd-radius-sm)] bg-[var(--pd-color-coral)]/20 px-3 py-1.5 text-xs font-medium text-[var(--pd-color-accent-ink)]"
        >
          {snapshot.degradedReason}
        </div>
      )}

      {snapshot.status === 'error' && snapshot.errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--pd-radius-sm)] bg-[var(--pd-color-danger)]/25 px-3 py-1.5 text-xs text-[var(--pd-color-accent-ink)]"
        >
          <span className="min-w-0 truncate">{snapshot.errorMessage}</span>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void engine.loadSong(pack)}
              className="octo-press shrink-0 rounded-full bg-[var(--pd-color-surface-raised)] px-3 py-1 font-semibold text-[var(--pd-color-ink)]"
            >
              重新加载
            </button>
            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={() => void handleLoadSyntheticDemo()}
                className="octo-press shrink-0 rounded-full bg-[var(--pd-color-accent-ink)]/18 px-3 py-1 font-semibold text-[var(--pd-color-accent-ink)]"
              >
                加载演示音轨
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="shrink-0 sm:px-6 sm:pt-3 sm:pb-4 min-[861px]:px-8">
      <footer
        data-testid="global-player-bar"
        className={`octo-player-dock octo-dark-surface mx-auto max-w-4xl ${
          isWidePlayer ? 'px-5 pt-3' : 'px-3 pt-1.5'
        }`}
      >
        {isWidePlayer ? (
          <div className="flex flex-col gap-2.5">
            {renderAlerts()}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex min-w-[220px] flex-1 items-center gap-3">
                {renderPlayButton(false)}
                {snapshot.status === 'loading' ? (
                  <LoadingProgressTrack
                    loadProgress={snapshot.loadProgress}
                    pendingPlay={snapshot.pendingPlay}
                  />
                ) : (
                  <PlayerProgress engine={engine} durationSec={displayDuration} />
                )}
              </div>
              {renderListeningModes(false)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              {renderSpeedControls()}
              {renderLoopControls()}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {renderAlerts()}

            {mobileExpanded && (
              <div
                data-testid="mobile-player-expanded"
                className="octo-surface-enter space-y-2.5 border-b border-[var(--pd-color-accent-ink)]/12 pt-1 pb-2.5 text-xs"
              >
                {renderListeningModes(true)}
                {renderSpeedControls()}
                {renderLoopControls()}
              </div>
            )}

            <div className="flex items-center gap-2">
              {snapshot.status === 'loading' ? (
                <LoadingProgressTrack
                  loadProgress={snapshot.loadProgress}
                  pendingPlay={snapshot.pendingPlay}
                />
              ) : (
                <PlayerProgress engine={engine} durationSec={displayDuration} compact />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pb-0.5">
              <div className="flex min-w-0 items-center gap-2.5">
                {renderPlayButton(true)}
                <button
                  type="button"
                  onClick={() => setMobileExpanded((prev) => !prev)}
                  className="octo-press flex min-h-9 min-w-0 items-center gap-1.5 rounded-full bg-[var(--pd-color-accent-ink)]/8 px-3 text-xs font-medium text-[var(--pd-color-accent-ink)]/90"
                >
                  <span className="truncate">{activeModeLabel}</span>
                  <span aria-hidden="true" className="opacity-45">
                    ·
                  </span>
                  <span className="octo-nums shrink-0 font-semibold text-[var(--pd-color-coral)]">
                    {formatPresetSpeed(snapshot.playbackRate)}
                  </span>
                  <span aria-hidden="true" className="opacity-45">
                    ·
                  </span>
                  <span className="shrink-0">{activeLoopLabel}</span>
                </button>
              </div>

              <button
                type="button"
                aria-expanded={mobileExpanded}
                aria-label={mobileExpanded ? '收起播放设置' : '展开播放设置'}
                onClick={() => setMobileExpanded((prev) => !prev)}
                className="octo-press inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-[var(--pd-color-accent-ink)]/12 px-3 text-xs font-semibold text-[var(--pd-color-accent-ink)]"
              >
                <IconSliders className="h-3.5 w-3.5" />
                <span>调音</span>
                {mobileExpanded ? (
                  <IconChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <IconChevronUp className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
