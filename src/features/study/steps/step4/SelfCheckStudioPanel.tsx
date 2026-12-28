import { useEffect, useRef, useState } from 'react';
import {
  IconHeadphones,
  IconMic,
  IconPlay,
  IconSpeaker,
  IconStop,
} from '../../../../components/Icons';
import { SegmentedCapsule } from '../../../../components/SegmentedCapsule';
import {
  SelfCheckRecorder,
  type SelfCheckPlaybackMode,
  type SelfCheckRecorderSnapshot,
} from '../../../../audio/selfCheckRecorder';
import type { LyricLineV1, SegmentV1 } from '../../../../domain/types';

export interface SelfCheckStudioPanelProps {
  segment: SegmentV1;
  activeLine: LyricLineV1 | undefined;
  headphoneMode: boolean;
  recordingOffsetMs: number;
  onHeadphoneModeChange: (enabled: boolean) => void;
  onOffsetMsChange: (offsetMs: number) => void;
}

type RecordScope = 'line' | 'segment';

const SCOPE_OPTIONS: ReadonlyArray<{ value: RecordScope; label: string }> = [
  { value: 'line', label: '当前乐句' },
  { value: 'segment', label: '当前乐段' },
];

const PLAYBACK_MODE_LABELS: ReadonlyArray<{ id: SelfCheckPlaybackMode; label: string }> = [
  { id: 'original', label: '原声参考' },
  { id: 'recording', label: '我的录音' },
  { id: 'overlay', label: '对比叠听' },
];

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) {
    return '0.0s';
  }
  return `${sec.toFixed(1)}s`;
}

function formatOffsetMs(ms: number): string {
  if (ms > 0) return `+${ms} ms`;
  return `${ms} ms`;
}

const INITIAL_SNAPSHOT: SelfCheckRecorderSnapshot = {
  status: 'idle',
  hasRecording: false,
  durationSec: 0,
  mimeType: null,
  playbackMode: 'recording',
  range: null,
  errorMessage: null,
  errorKind: null,
  audioSessionSwitched: false,
};

export function SelfCheckStudioPanel({
  segment,
  activeLine,
  headphoneMode,
  recordingOffsetMs,
  onHeadphoneModeChange,
  onOffsetMsChange,
}: SelfCheckStudioPanelProps) {
  const [scope, setScope] = useState<RecordScope>('segment');
  const [snapshot, setSnapshot] = useState<SelfCheckRecorderSnapshot>(INITIAL_SNAPSHOT);
  const recorderRef = useRef<SelfCheckRecorder | null>(null);

  useEffect(() => {
    const recorder = new SelfCheckRecorder();
    recorderRef.current = recorder;
    setSnapshot(recorder.getSnapshot());
    const unsubscribe = recorder.subscribe(setSnapshot);
    return () => {
      unsubscribe();
      recorder.dispose();
      recorderRef.current = null;
    };
  }, []);

  const targetRange =
    scope === 'line' && activeLine
      ? { startSec: activeLine.startSec, endSec: activeLine.endSec }
      : { startSec: segment.startSec, endSec: segment.endSec };

  const isRecording = snapshot.status === 'recording';
  const isDecoding = snapshot.status === 'decoding';
  const isPlaying = snapshot.status === 'playing';

  const handleToggleRecord = async () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (isRecording) {
      await recorder.stopRecording();
      return;
    }
    await recorder.startRecording({
      headphoneMode,
      range: targetRange,
      monitorOriginal: true,
    });
  };

  const handleSelectPlaybackMode = (mode: SelfCheckPlaybackMode) => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    recorder.setPlaybackMode(mode);
    if (mode === 'original' || snapshot.hasRecording) {
      void recorder.play(mode, { offsetMs: recordingOffsetMs });
    }
  };

  const handleTogglePlayback = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (isPlaying) {
      recorder.stopPlayback();
      return;
    }
    void recorder.play(snapshot.playbackMode, { offsetMs: recordingOffsetMs });
  };

  const handleClear = () => {
    recorderRef.current?.clear();
  };

  return (
    <section
      data-testid="step4-recorder-panel"
      aria-label="本地自查录音对比"
      className="octo-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold text-[var(--pd-color-ink)] sm:text-base">
            本地自查录音对比
          </h3>
          <p className="mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">
            无打分、不上传：仅用于跟原曲对照回放，听清咬字与节奏。
          </p>
        </div>

        <SegmentedCapsule
          ariaLabel="录音范围"
          options={SCOPE_OPTIONS}
          value={scope}
          onChange={setScope}
          variant="navy"
          compact
        />
      </div>

      {/* Headphone / Speaker Toggle */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={headphoneMode}
          onClick={() => onHeadphoneModeChange(true)}
          className={`octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${
            headphoneMode
              ? 'border-[var(--pd-color-success)] bg-[var(--pd-color-success)]/12 text-[var(--pd-color-success)]'
              : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink-muted)] hover:text-[var(--pd-color-ink)]'
          }`}
        >
          <IconHeadphones className="h-4 w-4" />
          <span>已戴耳机（高保真）</span>
        </button>
        <button
          type="button"
          aria-pressed={!headphoneMode}
          onClick={() => onHeadphoneModeChange(false)}
          className={`octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${
            !headphoneMode
              ? 'border-[var(--pd-color-accent)]/50 bg-[var(--pd-color-coral-soft)] text-[var(--pd-color-accent)]'
              : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink-muted)] hover:text-[var(--pd-color-ink)]'
          }`}
        >
          <IconSpeaker className="h-4 w-4" />
          <span>外放模式（开启回声消除）</span>
        </button>
      </div>

      {/* Bluetooth HFP Tip */}
      <p className="mt-3 rounded-[var(--pd-radius-sm)] bg-[var(--pd-color-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--pd-color-ink-muted)]">
        <strong className="font-semibold text-[var(--pd-color-ink)]">蓝牙提示：</strong>
        若同时使用蓝牙耳机播放与录音，系统会触发 HFP 电话音质降级导致伴奏发闷，建议改用设备内置麦克风作为输入。
      </p>

      {/* Error Alert */}
      {snapshot.errorMessage && (
        <div
          role="alert"
          className="mt-3 rounded-[var(--pd-radius-sm)] border border-[var(--pd-color-danger)]/35 bg-[var(--pd-color-danger)]/8 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--pd-color-danger)]"
        >
          {snapshot.errorMessage}
        </div>
      )}

      {/* Record / Playback Controls */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void handleToggleRecord()}
          disabled={isDecoding}
          className={`octo-press inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-60 ${
            isRecording
              ? 'bg-[var(--pd-color-danger)] text-[var(--pd-color-accent-ink)]'
              : 'octo-dark-surface bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)] hover:bg-[var(--pd-color-navy-soft)]'
          }`}
        >
          {isRecording ? (
            <IconStop className="h-3.5 w-3.5" />
          ) : (
            <IconMic className="h-4 w-4 text-[var(--pd-color-coral)]" />
          )}
          <span>
            {isRecording
              ? '停止并解码'
              : isDecoding
                ? '正在解码…'
                : snapshot.hasRecording
                  ? '重新录制'
                  : '开始自查录音'}
          </span>
        </button>

        {snapshot.hasRecording && (
          <>
            <button
              type="button"
              onClick={handleTogglePlayback}
              className="octo-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--pd-color-ink)]"
            >
              {isPlaying ? <IconStop className="h-3.5 w-3.5" /> : <IconPlay className="h-3.5 w-3.5" />}
              <span>{isPlaying ? '停止回放' : '回放对比'}</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="octo-press min-h-11 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-4 py-2 text-xs font-semibold text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-danger)]/40 hover:text-[var(--pd-color-danger)]"
            >
              清除录音
            </button>
            <span className="octo-nums text-xs font-medium text-[var(--pd-color-ink-muted)]">
              已录制 {formatDuration(snapshot.durationSec)}
              {snapshot.mimeType ? ` · ${snapshot.mimeType}` : ''}
            </span>
          </>
        )}
      </div>

      {/* A/B Comparison Switch & Offset Slider */}
      <div className="mt-4 flex flex-col gap-3 border-t border-[var(--pd-color-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedCapsule
          ariaLabel="对比回放模式"
          options={PLAYBACK_MODE_LABELS.map((item) => ({
            value: item.id,
            label: item.label,
            disabled: item.id !== 'original' && !snapshot.hasRecording,
          }))}
          value={snapshot.playbackMode}
          onChange={handleSelectPlaybackMode}
          variant="accent"
          compact
        />

        <div className="flex flex-1 flex-wrap items-center gap-2.5 sm:max-w-xs sm:justify-end">
          <label
            htmlFor="self-check-offset-slider"
            className="text-xs font-semibold text-[var(--pd-color-ink-muted)]"
          >
            录音偏移微调
          </label>
          <input
            id="self-check-offset-slider"
            type="range"
            min={-500}
            max={500}
            step={10}
            value={recordingOffsetMs}
            onChange={(e) => onOffsetMsChange(Number(e.target.value))}
            className="octo-range appearance-none h-6 w-28 rounded-full"
          />
          <span className="octo-nums w-16 text-right text-xs font-bold text-[var(--pd-color-ink)]">
            {formatOffsetMs(recordingOffsetMs)}
          </span>
          {recordingOffsetMs !== 0 && (
            <button
              type="button"
              onClick={() => onOffsetMsChange(0)}
              className="octo-press min-h-8 rounded-full bg-[var(--pd-color-surface-recessed)] px-2.5 text-[11px] font-semibold text-[var(--pd-color-ink)]"
            >
              归零
            </button>
          )}
        </div>
      </div>

      {/* Memory-only Privacy Note */}
      <p className="mt-3 text-xs leading-relaxed text-[var(--pd-color-ink-muted)]">
        隐私说明：自查录音仅留存当前会话内存，不上传、不落盘；刷新页面或点击「清除录音」后立即释放。
      </p>
    </section>
  );
}
