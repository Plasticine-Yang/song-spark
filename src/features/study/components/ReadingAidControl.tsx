import { SegmentedCapsule } from '../../../components/SegmentedCapsule';
import { READING_AID_LABELS } from '../../../domain/segments';
import type { ReadingAidLevel, TranslationMode } from '../../../domain/types';

export interface ReadingAidControlProps {
  readingAid: ReadingAidLevel;
  onReadingAidChange: (level: ReadingAidLevel) => void;
  translationMode?: TranslationMode;
  onTranslationModeChange?: (mode: TranslationMode) => void;
  showTranslationToggle?: boolean;
  compact?: boolean;
}

const READING_AID_OPTIONS: Array<{ value: ReadingAidLevel; label: string; hint: string }> = [
  { value: 'starter', label: READING_AID_LABELS.starter, hint: '假名 + 罗马音' },
  { value: 'intermediate', label: READING_AID_LABELS.intermediate, hint: '仅假名' },
  { value: 'native', label: READING_AID_LABELS.native, hint: '零注音' },
];

const TRANSLATION_OPTIONS: Array<{ value: TranslationMode; label: string }> = [
  { value: 'natural', label: '意译' },
  { value: 'literal', label: '直译' },
  { value: 'hidden', label: '隐藏' },
];

export function ReadingAidControl({
  readingAid,
  onReadingAidChange,
  translationMode = 'natural',
  onTranslationModeChange,
  showTranslationToggle = false,
  compact = false,
}: ReadingAidControlProps) {
  return (
    <div
      className={`flex flex-wrap items-center gap-3 ${compact ? 'text-xs' : 'text-sm'}`}
      data-testid="reading-aid-control"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[var(--pd-color-ink-muted)]">注音档位</span>
        <SegmentedCapsule
          ariaLabel="注音档位"
          value={readingAid}
          onChange={onReadingAidChange}
          options={READING_AID_OPTIONS.map((o) => ({
            value: o.value,
            label: o.label,
            title: o.hint,
          }))}
          variant="light"
          compact={compact}
        />
      </div>

      {showTranslationToggle && onTranslationModeChange && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--pd-color-ink-muted)]">译文</span>
          <SegmentedCapsule
            ariaLabel="译文显示模式"
            value={translationMode}
            onChange={onTranslationModeChange}
            options={TRANSLATION_OPTIONS}
            variant="light"
            compact={compact}
          />
        </div>
      )}
    </div>
  );
}
