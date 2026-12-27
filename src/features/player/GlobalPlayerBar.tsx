import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { DualStemAudioEngine, EngineSnapshot } from '../../audio/DualStemAudioEngine';
import { getAudioEngine } from '../../audio/engineInstance';
import { LISTENING_MODES, SPEED_PRESETS } from '../../audio/gainMap';
import { formatTimeSec, LOOP_MODES } from '../../audio/loopMath';
import { createSyntheticDualStemWavBuffers } from '../../audio/syntheticWav';
import { getDefaultSegment } from '../../domain/segments';
import type { LoopMode, LyricLineV1, SegmentV1, SongPackV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';

export interface GlobalPlayerBarProps {
  pack: SongPackV1;
  engine?: DualStemAudioEngine;
}

interface PlayerProgressProps {
  engine: DualStemAudioEngine;
  durationSec: number;
}

/**
 * High-frequency playback progress bar isolated via DOM refs so frame updates
 * never trigger React re-renders in GlobalPlayerBar or StudyWorkbench.
 */
const PlayerProgress = memo(function PlayerProgress({ engine, durationSec }: PlayerProgressProps) {
  const rangeRef = useRef<HTMLInputElement | null>(null);
  const currentTimeRef = useRef<HTMLSpanElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    const applyTime = (timeSec: number) => {
      if (isDraggingRef.current) {
        return;
      }
      const safeDuration = durationSec > 0 ? durationSec : 0;
      const clamped = safeDuration > 0 ? Math.max(0, Math.min(safeDuration, timeSec)) : 0;
      if (currentTimeRef.current) {
        currentTimeRef.current.textContent = formatTimeSec(clamped);
      }
      if (rangeRef.current) {
        rangeRef.current.value = clamped.toFixed(2);
      }
      if (fillRef.current) {
        const pct = safeDuration > 0 ? (clamped / safeDuration) * 100 : 0;
        fillRef.current.style.width = `${pct}%`;
      }
    };

    applyTime(engine.getCurrentTime());
    return engine.subscribeTime(applyTime);
  }, [engine, durationSec]);

  const safeMax = durationSec > 0 ? durationSec : 1;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <span
        ref={currentTimeRef}
        data-testid="player-current-time"
        className="w-10 shrink-0 text-right font-mono text-xs tabular-nums text-stone-600"
      >
        0:00
      </span>
      <div className="relative flex h-8 flex-1 items-center">
        <div className="pointer-events-none h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
          <div ref={fillRef} className="h-full bg-amber-500" style={{ width: '0%' }} />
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
          onChange={(e) => {
            const val = Number(e.target.value);
            if (currentTimeRef.current) {
              currentTimeRef.current.textContent = formatTimeSec(val);
            }
            if (fillRef.current && durationSec > 0) {
              fillRef.current.style.width = `${Math.max(0, Math.min(100, (val / durationSec) * 100))}%`;
            }
            if (!isDraggingRef.current) {
              engine.seek(val);
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      </div>
      <span className="w-10 shrink-0 font-mono text-xs tabular-nums text-stone-500">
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

export function GlobalPlayerBar({ pack, engine: engineProp }: GlobalPlayerBarProps) {
  const engine = useMemo(() => engineProp ?? getAudioEngine(), [engineProp]);
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() => engine.getSnapshot());
  const [abDraft, setAbDraft] = useState<{ a: number; b: number }>({
    a: 0,
    b: pack.durationSec > 0 ? Math.min(pack.durationSec, 10) : 10,
  });

  const activeSegmentId = useAppStore((s) => s.activeSegmentId);
  const activeLineId = useAppStore((s) => s.activeLineId);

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

  return (
    <footer
      data-testid="global-player-bar"
      className="sticky bottom-0 z-20 border-t border-stone-200 bg-white/95 px-3 py-2.5 shadow-[0_-4px_16px_rgba(28,25,23,0.06)] backdrop-blur sm:px-4"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-2">
        {snapshot.status === 'degraded' && snapshot.degradedReason && (
          <div
            role="status"
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900"
          >
            {snapshot.degradedReason}
          </div>
        )}

        {snapshot.status === 'error' && snapshot.errorMessage && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-900"
          >
            <span className="min-w-0 truncate">{snapshot.errorMessage}</span>
            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={() => void handleLoadSyntheticDemo()}
                className="shrink-0 rounded-md border border-red-300 bg-white px-2.5 py-1 font-medium text-red-800 hover:bg-red-100"
              >
                加载演示音轨
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {/* Primary transport + scrubber */}
          <div className="flex min-w-[220px] flex-1 items-center gap-2.5">
            <button
              type="button"
              aria-label={snapshot.isPlaying ? '暂停' : '播放'}
              onClick={() => void engine.togglePlay()}
              disabled={snapshot.status === 'loading' || snapshot.status === 'error'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-900 text-sm font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              {snapshot.isPlaying ? '❚❚' : '▶'}
            </button>
            <PlayerProgress engine={engine} durationSec={displayDuration} />
          </div>

          {/* Listening modes (4-tier crossfade) */}
          <div
            role="group"
            aria-label="监听模式"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-stone-100 p-1"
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
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-medium transition sm:min-h-[32px] ${
                    active
                      ? 'bg-white text-stone-900 shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {/* Speed presets */}
          <div role="group" aria-label="播放倍速" className="flex items-center gap-1">
            <span className="mr-1 text-stone-500">倍速</span>
            {SPEED_PRESETS.map((rate) => {
              const active = Math.abs(snapshot.playbackRate - rate) < 0.001;
              return (
                <button
                  key={rate}
                  type="button"
                  aria-pressed={active}
                  onClick={() => engine.setPlaybackRate(rate)}
                  className={`min-h-[34px] rounded-lg border px-2 font-mono text-xs tabular-nums transition sm:min-h-[28px] ${
                    active
                      ? 'border-amber-400 bg-amber-50 font-semibold text-amber-900'
                      : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                  }`}
                >
                  {formatPresetSpeed(rate)}
                </button>
              );
            })}
          </div>

          {/* Loop selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div role="group" aria-label="循环模式" className="flex items-center gap-1">
              <span className="mr-1 text-stone-500">循环</span>
              {LOOP_MODES.map((mode) => {
                const active = snapshot.loop.mode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectLoop(mode.id)}
                    className={`min-h-[34px] rounded-lg border px-2.5 text-xs transition sm:min-h-[28px] ${
                      active
                        ? 'border-stone-900 bg-stone-900 font-medium text-white'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                    }`}
                  >
                    {mode.shortLabel}
                  </button>
                );
              })}
            </div>

            {snapshot.loop.mode === 'ab' && (
              <div className="flex items-center gap-1 font-mono text-[11px] text-stone-600">
                <button
                  type="button"
                  onClick={handleSetA}
                  className="rounded border border-stone-300 bg-white px-1.5 py-1 hover:bg-stone-50"
                >
                  设A {formatTimeSec(snapshot.loop.startSec ?? abDraft.a)}
                </button>
                <span>–</span>
                <button
                  type="button"
                  onClick={handleSetB}
                  className="rounded border border-stone-300 bg-white px-1.5 py-1 hover:bg-stone-50"
                >
                  设B {formatTimeSec(snapshot.loop.endSec ?? abDraft.b)}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
