import { useEffect, useRef, useState } from 'react';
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

const PLAYBACK_MODES: ReadonlyArray<{ id: SelfCheckPlaybackMode; label: string }> = [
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
      className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-stone-900 sm:text-base">本地自查录音对比</h3>
          <p className="mt-0.5 text-xs text-stone-500">
            无打分、不上传：仅用于跟原曲对照回放，听清咬字与节奏。
          </p>
        </div>

        <div
          role="group"
          aria-label="录音范围"
          className="inline-flex rounded-xl border border-stone-200 bg-white p-0.5"
        >
          <button
            type="button"
            aria-pressed={scope === 'line'}
            onClick={() => setScope('line')}
            className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              scope === 'line'
                ? 'bg-stone-900 text-white'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            当前乐句
          </button>
          <button
            type="button"
            aria-pressed={scope === 'segment'}
            onClick={() => setScope('segment')}
            className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              scope === 'segment'
                ? 'bg-stone-900 text-white'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            当前乐段
          </button>
        </div>
      </div>

      {/* Headphone / Speaker Toggle */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={headphoneMode}
          onClick={() => onHeadphoneModeChange(true)}
          className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
            headphoneMode
              ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
              : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
          }`}
        >
          已戴耳机（高保真）
        </button>
        <button
          type="button"
          aria-pressed={!headphoneMode}
          onClick={() => onHeadphoneModeChange(false)}
          className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
            !headphoneMode
              ? 'border-amber-500 bg-amber-50 text-amber-900'
              : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
          }`}
        >
          外放模式（开启回声消除）
        </button>
      </div>

      {/* Bluetooth HFP Tip */}
      <p className="mt-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-900">
        蓝牙提示：若同时使用蓝牙耳机播放与录音，系统会触发 HFP 电话音质降级导致伴奏发闷，建议改用设备内置麦克风作为输入。
      </p>

      {/* Error Alert */}
      {snapshot.errorMessage && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-800"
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
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:opacity-60 ${
            isRecording
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'bg-stone-900 text-white hover:bg-stone-800'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              isRecording ? 'animate-pulse bg-white' : 'bg-rose-400'
            }`}
          />
          {isRecording
            ? '停止并解码'
            : isDecoding
              ? '正在解码…'
              : snapshot.hasRecording
                ? '重新录制'
                : '开始自查录音'}
        </button>

        {snapshot.hasRecording && (
          <>
            <button
              type="button"
              onClick={handleTogglePlayback}
              className="min-h-11 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 transition hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              {isPlaying ? '停止回放' : '回放对比'}
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-600 transition hover:border-rose-300 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              清除录音
            </button>
            <span className="text-xs font-medium text-stone-500">
              已录制 {formatDuration(snapshot.durationSec)}
              {snapshot.mimeType ? ` · ${snapshot.mimeType}` : ''}
            </span>
          </>
        )}
      </div>

      {/* A/B Comparison Switch & Offset Slider */}
      <div className="mt-4 flex flex-col gap-3 border-t border-stone-200/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="对比回放模式"
          className="inline-flex rounded-xl border border-stone-200 bg-white p-0.5"
        >
          {PLAYBACK_MODES.map((item) => {
            const active = snapshot.playbackMode === item.id;
            const disabled = item.id !== 'original' && !snapshot.hasRecording;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => handleSelectPlaybackMode(item.id)}
                className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:cursor-not-allowed disabled:opacity-45 ${
                  active
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2 sm:max-w-xs sm:justify-end">
          <label
            htmlFor="self-check-offset-slider"
            className="text-xs font-medium text-stone-600"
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
            className="h-2 w-28 cursor-pointer accent-amber-500"
          />
          <span className="w-16 text-right font-mono text-xs font-semibold text-stone-800">
            {formatOffsetMs(recordingOffsetMs)}
          </span>
          {recordingOffsetMs !== 0 && (
            <button
              type="button"
              onClick={() => onOffsetMsChange(0)}
              className="min-h-8 rounded-md border border-stone-200 bg-white px-2 text-[11px] text-stone-600 hover:text-stone-900"
            >
              归零
            </button>
          )}
        </div>
      </div>

      {/* Memory-only Privacy Note */}
      <p className="mt-3 text-[11px] text-stone-500">
        隐私说明：自查录音仅留存当前会话内存，不上传、不落盘；刷新页面或点击「清除录音」后立即释放。
      </p>
    </section>
  );
}
