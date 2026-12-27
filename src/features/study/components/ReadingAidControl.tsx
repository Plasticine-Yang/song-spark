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
        <span className="text-xs font-medium text-stone-500">注音档位</span>
        <div
          role="group"
          aria-label="注音档位"
          className="inline-flex rounded-xl border border-stone-200 bg-stone-100/80 p-0.5"
        >
          {READING_AID_OPTIONS.map((option) => {
            const active = readingAid === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                title={option.hint}
                onClick={() => onReadingAidChange(option.value)}
                className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
                  active
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {showTranslationToggle && onTranslationModeChange && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-stone-500">译文</span>
          <div
            role="group"
            aria-label="译文显示模式"
            className="inline-flex rounded-xl border border-stone-200 bg-stone-100/80 p-0.5"
          >
            {TRANSLATION_OPTIONS.map((option) => {
              const active = translationMode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onTranslationModeChange(option.value)}
                  className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
                    active
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
