import { useEffect, useState } from 'react';
import { IconArrowLeft, IconAward, IconSparkles } from '../../../components/Icons';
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
    <section data-testid="step4-sing-card" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[var(--pd-color-coral-soft)] px-2.5 py-0.5 font-semibold text-[var(--pd-color-accent)]">
              Step 4 · 跟唱验收
            </span>
            <span className="octo-nums text-[var(--pd-color-ink-muted)]">
              {segment.lines.length} 个乐句
            </span>
            {segment.sharedProgressGroup && (
              <span className="text-[var(--pd-color-ink-muted)]">· 重复乐段共享进度</span>
            )}
          </div>
          <h2 className="font-display mt-2.5 text-2xl font-extrabold tracking-[-0.03em] text-[var(--pd-color-ink)]">
            {segment.title}
          </h2>
          <p className="mt-1 text-sm text-[var(--pd-color-ink-muted)]">
            按自己的节奏从慢速原唱一路挑战到纯伴奏零注音，无分数压力，开口唱下来就算赢。
          </p>
        </div>

        <div className="rounded-[var(--pd-radius-md)] bg-[var(--pd-color-surface-recessed)] px-4 py-3 text-right">
          <div className="text-[11px] font-medium text-[var(--pd-color-ink-muted)]">本乐段状态</div>
          <div className="octo-nums mt-0.5 text-sm font-bold text-[var(--pd-color-ink)]">
            {isCompleted ? '已通关' : `${checklist.filter(Boolean).length}/3 自检完成`}
          </div>
          {segProgress?.highestBadge && (
            <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--pd-color-accent)]">
              <IconAward className="h-3.5 w-3.5 shrink-0" />
              <span>{segProgress.highestBadge}</span>
            </div>
          )}
        </div>
      </div>

      {/* Three Challenge Presets */}
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[var(--pd-color-ink)]">
            三档一键挑战预设
          </h3>
          <span className="text-xs text-[var(--pd-color-ink-muted)]">
            当前组合可点亮：
            <strong className="ml-1 font-semibold text-[var(--pd-color-accent)]">
              {candidateBadge.label}
            </strong>
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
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
                className={`octo-press flex min-h-20 flex-col items-start rounded-[var(--pd-radius-md)] border p-4 text-left ${
                  isMatched
                    ? 'octo-dark-surface border-[var(--pd-color-navy)] bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)] shadow-[var(--octo-shadow-pill)]'
                    : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] text-[var(--pd-color-ink)] hover:border-[var(--pd-color-accent)]/40'
                }`}
              >
                <span
                  className={`text-sm font-bold ${
                    isMatched ? 'text-[var(--pd-color-coral)]' : 'text-[var(--pd-color-ink)]'
                  }`}
                >
                  {preset.label}
                </span>
                <span
                  className={`mt-1 text-xs leading-relaxed ${
                    isMatched
                      ? 'text-[var(--pd-color-accent-ink)]/80'
                      : 'text-[var(--pd-color-ink-muted)]'
                  }`}
                >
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
      <div data-testid="step4-checklist" className="octo-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[var(--pd-color-ink)] sm:text-base">
              无分数毕业自检清单（3 项）
            </h3>
            <p className="mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">
              无需满分或系统打分，自己觉得顺畅即可勾选通关。
            </p>
          </div>
          <span className="octo-nums text-xs font-semibold text-[var(--pd-color-ink-muted)]">
            全曲进度：{completedGroups}/{totalGroups} 组乐段
          </span>
        </div>

        <ul className="mt-4 divide-y divide-[var(--pd-color-border)]/80">
          {SELF_CHECK_ITEMS.map((text, index) => {
            const idx = index as 0 | 1 | 2;
            const checked = Boolean(checklist[idx]);
            return (
              <li key={text}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 py-3 transition-colors hover:bg-[var(--pd-color-bg)]/50">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklistItem(pack.id, progressKey, idx)}
                    className="octo-checkbox appearance-none"
                  />
                  <span
                    className={`text-sm ${
                      checked
                        ? 'font-semibold text-[var(--pd-color-ink)]'
                        : 'text-[var(--pd-color-ink-muted)]'
                    }`}
                  >
                    {text}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pd-color-border)] pt-4">
          <button
            type="button"
            onClick={() => setStage('recall')}
            className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--pd-color-surface-recessed)] px-4 py-2 text-xs font-semibold text-[var(--pd-color-ink)] sm:text-sm"
          >
            <IconArrowLeft className="h-3.5 w-3.5" />
            <span>回到轻提取自测</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {!allChecked && (
              <span className="text-xs font-semibold text-[var(--pd-color-accent)]">
                请先勾选全部 3 项自检清单
              </span>
            )}
            {isCompleted && allChecked && (
              <span className="text-xs font-semibold text-[var(--pd-color-success)]">
                已点亮：{segProgress?.highestBadge ?? candidateBadge.label}
              </span>
            )}
            <button
              type="button"
              disabled={!allChecked}
              onClick={handleConfirmGraduation}
              className={`octo-press min-h-11 rounded-full px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:bg-[var(--pd-color-surface-recessed)] disabled:text-[var(--pd-color-ink-muted)] ${
                allChecked
                  ? 'bg-[var(--pd-color-success)] text-[var(--pd-color-accent-ink)]'
                  : 'bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)]'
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
          className="octo-navy-banner octo-dark-surface flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"
        >
          <div className="min-w-0 max-w-xl">
            <h3 className="font-display flex items-center gap-2 text-base font-bold text-[var(--pd-color-accent-ink)]">
              <IconSparkles className="h-5 w-5 shrink-0 text-[var(--pd-color-coral)]" />
              <span>恭喜！本曲全部 {totalGroups} 组乐段已通关</span>
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--pd-color-accent-ink)]/80 sm:text-sm">
              你已经把整首歌从理解拆解唱到了验收毕业。打开「单曲收获卡」回顾攒下的可迁移表达与最高徽标吧。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTakeawayModalOpen(true)}
            className="octo-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[var(--pd-color-accent)] px-5 py-2.5 text-sm font-bold text-[var(--pd-color-accent-ink)]"
          >
            <IconAward className="h-4 w-4" />
            <span>单曲收获卡</span>
          </button>
        </div>
      )}
    </section>
  );
}
