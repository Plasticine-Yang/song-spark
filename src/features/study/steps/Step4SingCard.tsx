import { useEffect, useState } from 'react';
import { getAudioEngine } from '../../../audio/engineInstance';
import type { EngineSnapshot } from '../../../audio/DualStemAudioEngine';
import {
  SELF_CHECK_ITEMS,
  SING_PRESETS,
  computeChallengeBadge,
  countCompletedUniqueSegments,
  isSongGraduated,
  pickHigherBadge,
  type SingPreset,
} from '../../../domain/graduation';
import { getSegmentProgressKey } from '../../../domain/segments';
import type { LyricLineV1, SegmentV1, SongPackV1 } from '../../../domain/types';
import { useAppStore } from '../../../store/useAppStore';
import { SelfCheckStudioPanel } from './step4/SelfCheckStudioPanel';
import { TeleprompterPanel } from './step4/TeleprompterPanel';

export interface Step4SingCardProps {
  pack: SongPackV1;
  segment: SegmentV1;
}

export function Step4SingCard({ pack, segment }: Step4SingCardProps) {
  const engine = getAudioEngine();
  const [engineSnap, setEngineSnap] = useState<EngineSnapshot>(() => engine.getSnapshot());

  const activeLineId = useAppStore((s) => s.activeLineId);
  const readingAid = useAppStore((s) => s.readingAid);
  const translationMode = useAppStore((s) => s.translationMode);
  const peekedLineIds = useAppStore((s) => s.peekedLineIds);
  const headphoneMode = useAppStore((s) => s.headphoneMode);
  const recordingOffsetMs = useAppStore((s) => s.recordingOffsetMs);
  const progress = useAppStore((s) => s.progress);

  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setReadingAid = useAppStore((s) => s.setReadingAid);
  const togglePeekLine = useAppStore((s) => s.togglePeekLine);
  const setHeadphoneMode = useAppStore((s) => s.setHeadphoneMode);
  const setRecordingOffsetMs = useAppStore((s) => s.setRecordingOffsetMs);
  const toggleChecklistItem = useAppStore((s) => s.toggleChecklistItem);
  const completeSegment = useAppStore((s) => s.completeSegment);
  const setTakeawayModalOpen = useAppStore((s) => s.setTakeawayModalOpen);
  const setStage = useAppStore((s) => s.setStage);

  useEffect(() => {
    setEngineSnap(engine.getSnapshot());
    return engine.subscribeState(setEngineSnap);
  }, [engine]);

  const progressKey = getSegmentProgressKey(segment);
  const songProgress = progress[pack.id];
  const segProgress = songProgress?.segments[progressKey];
  const checklist = segProgress?.checklist ?? [false, false, false];
  const isCompleted = Boolean(segProgress?.completedAt);
  const allChecked = checklist.every(Boolean);

  const candidateBadge = computeChallengeBadge({
    readingAid,
    listeningMode: engineSnap.listeningMode,
    rate: engineSnap.playbackRate,
  });

  const { completed: completedGroups, total: totalGroups } = countCompletedUniqueSegments(
    pack,
    songProgress,
  );
  const songGraduated = isSongGraduated(pack, songProgress);

  const activeLine: LyricLineV1 | undefined =
    segment.lines.find((line) => line.id === activeLineId) ?? segment.lines[0];

  const handleApplyPreset = (preset: SingPreset) => {
    engine.setPlaybackRate(preset.rate);
    engine.setListeningMode(preset.listeningMode);
    setReadingAid(preset.readingAid);
  };

  const handleConfirmGraduation = () => {
    const nextBadge = pickHigherBadge(segProgress?.highestBadge, candidateBadge.label);
    completeSegment(pack.id, progressKey, nextBadge);
  };

  return (
    <section
      data-testid="step4-sing-card"
      className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              Step 4 · 跟唱验收
            </span>
            <span className="text-xs text-stone-500">{segment.lines.length} 个乐句</span>
            {segment.sharedProgressGroup && (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                重复乐段共享进度
              </span>
            )}
          </div>
          <h2 className="mt-2.5 text-xl font-bold text-stone-900 sm:text-2xl">{segment.title}</h2>
          <p className="mt-1 text-sm text-stone-600">
            按自己的节奏从慢速原唱一路挑战到纯伴奏零注音，无分数压力，开口唱下来就算赢。
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-right">
          <div className="text-[11px] font-medium text-stone-500">本乐段状态</div>
          <div className="mt-0.5 text-sm font-bold text-stone-900">
            {isCompleted ? '已通关' : `${checklist.filter(Boolean).length}/3 自检完成`}
          </div>
          {segProgress?.highestBadge && (
            <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
              <span aria-hidden="true">🏅</span>
              <span>{segProgress.highestBadge}</span>
            </div>
          )}
        </div>
      </div>

      {/* Three Challenge Presets */}
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-stone-900">三档一键挑战预设</h3>
          <span className="text-xs text-stone-500">
            当前组合可点亮：<strong className="text-amber-800">{candidateBadge.label}</strong>
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {SING_PRESETS.map((preset) => {
            const isMatched =
              Math.abs(engineSnap.playbackRate - preset.rate) < 0.01 &&
              engineSnap.listeningMode === preset.listeningMode &&
              readingAid === preset.readingAid;

            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isMatched}
                onClick={() => handleApplyPreset(preset)}
                className={`flex min-h-16 flex-col items-start rounded-xl border p-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  isMatched
                    ? 'border-amber-500 bg-amber-50 shadow-xs ring-1 ring-amber-300'
                    : 'border-stone-200 bg-stone-50/70 hover:border-amber-300 hover:bg-amber-50/40'
                }`}
              >
                <span className="text-sm font-bold text-stone-900">{preset.label}</span>
                <span className="mt-1 text-xs leading-relaxed text-stone-600">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* High-Contrast Dark Teleprompter */}
      <TeleprompterPanel
        segment={segment}
        readingAid={readingAid}
        translationMode={translationMode}
        selectedLineId={activeLine?.id ?? null}
        peekedLineIds={peekedLineIds}
        onSelectLine={(line) => setActiveLineId(line.id)}
        onTogglePeekLine={togglePeekLine}
      />

      {/* Local Self-Check Recording Studio */}
      <SelfCheckStudioPanel
        segment={segment}
        activeLine={activeLine}
        headphoneMode={headphoneMode}
        recordingOffsetMs={recordingOffsetMs}
        onHeadphoneModeChange={setHeadphoneMode}
        onOffsetMsChange={setRecordingOffsetMs}
      />

      {/* 3-Item Scoreless Self-Check Checklist & Graduation */}
      <div
        data-testid="step4-checklist"
        className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-stone-900 sm:text-base">
              无分数毕业自检清单（3 项）
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              无需满分或系统打分，自己觉得顺畅即可勾选通关。
            </p>
          </div>
          <span className="text-xs font-medium text-stone-500">
            全曲进度：{completedGroups}/{totalGroups} 组乐段
          </span>
        </div>

        <ul className="mt-3.5 space-y-2.5">
          {SELF_CHECK_ITEMS.map((text, index) => {
            const idx = index as 0 | 1 | 2;
            const checked = Boolean(checklist[idx]);
            return (
              <li key={text}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/60 px-3.5 py-2.5 transition hover:border-amber-300 hover:bg-amber-50/40">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklistItem(pack.id, progressKey, idx)}
                    className="h-4 w-4 shrink-0 rounded accent-emerald-600"
                  />
                  <span
                    className={`text-sm ${
                      checked ? 'font-medium text-stone-900' : 'text-stone-700'
                    }`}
                  >
                    {text}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
          <button
            type="button"
            onClick={() => setStage('recall')}
            className="min-h-10 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm"
          >
            ← 回到轻提取自测
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {!allChecked && (
              <span className="text-xs font-medium text-amber-800">
                请先勾选全部 3 项自检清单
              </span>
            )}
            {isCompleted && allChecked && (
              <span className="text-xs font-medium text-emerald-700">
                已点亮：{segProgress?.highestBadge ?? candidateBadge.label}
              </span>
            )}
            <button
              type="button"
              disabled={!allChecked}
              onClick={handleConfirmGraduation}
              className={`min-h-11 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500 ${
                allChecked
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-stone-900 text-white hover:bg-stone-800'
              }`}
            >
              {isCompleted ? '更新最高徽标' : '确认本段通关'}
            </button>
          </div>
        </div>
      </div>

      {/* Full-Song Graduation Banner */}
      {songGraduated && (
        <div
          data-testid="song-graduated-banner"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-5"
        >
          <div>
            <h3 className="text-base font-bold text-amber-950">
              🎉 恭喜！本曲全部 {totalGroups} 组乐段已通关
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-amber-900/90 sm:text-sm">
              你已经把整首歌从理解拆解唱到了验收毕业。打开「单曲收获卡」回顾你攒下的可迁移表达与最高徽标吧。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTakeawayModalOpen(true)}
            className="min-h-11 shrink-0 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-amber-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
          >
            ★ 单曲收获卡
          </button>
        </div>
      )}
    </section>
  );
}
