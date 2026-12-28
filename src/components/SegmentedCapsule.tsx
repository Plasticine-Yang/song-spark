import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface SegmentedCapsuleOption<T extends string> {
  value: T;
  label: string;
  title?: string;
  disabled?: boolean;
}

export interface SegmentedCapsuleProps<T extends string> {
  ariaLabel: string;
  options: ReadonlyArray<SegmentedCapsuleOption<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: 'light' | 'navy' | 'accent';
  compact?: boolean;
  className?: string;
}

interface ThumbRect {
  x: number;
  width: number;
  visible: boolean;
}

/**
 * Octopot recessed segmented capsule with a smoothly sliding thumb indicator
 * driven by `transform: translateX(...)` for spatial continuity (`dials.motion: 6`).
 */
export function SegmentedCapsule<T extends string>({
  ariaLabel,
  options,
  value,
  onChange,
  variant = 'light',
  compact = false,
  className = '',
}: SegmentedCapsuleProps<T>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [thumb, setThumb] = useState<ThumbRect>({ x: 0, width: 0, visible: false });

  const measure = useCallback(() => {
    const activeIndex = options.findIndex((opt) => opt.value === value);
    const btn = activeIndex >= 0 ? buttonRefs.current[activeIndex] : null;
    if (!btn || btn.offsetWidth <= 0) {
      setThumb((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setThumb({
      x: btn.offsetLeft,
      width: btn.offsetWidth,
      visible: true,
    });
  }, [options, value]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure]);

  const trackClass =
    variant === 'navy'
      ? 'bg-[var(--pd-color-surface-recessed)]'
      : variant === 'accent'
        ? 'bg-[var(--pd-color-surface-recessed)]'
        : 'bg-[var(--pd-color-surface-recessed)]';

  const thumbClass =
    variant === 'navy'
      ? 'bg-[var(--pd-color-navy)] shadow-[var(--octo-shadow-pill)]'
      : variant === 'accent'
        ? 'bg-[var(--pd-color-accent)] shadow-[var(--octo-shadow-pill)]'
        : 'bg-[var(--pd-color-surface-raised)] shadow-[var(--octo-shadow-pill)]';

  const activeTextClass =
    variant === 'navy' || variant === 'accent'
      ? 'text-[var(--pd-color-accent-ink)]'
      : 'text-[var(--pd-color-ink)]';

  const idleTextClass = 'text-[var(--pd-color-ink-muted)] hover:text-[var(--pd-color-ink)]';

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      className={`relative inline-flex flex-wrap items-center rounded-full p-1 ${trackClass} ${className}`}
    >
      {thumb.visible && (
        <span
          aria-hidden="true"
          className={`octo-capsule-thumb pointer-events-none absolute top-1 bottom-1 left-0 rounded-full transition-transform duration-[var(--pd-motion-base)] ease-[var(--pd-motion-ease)] ${thumbClass}`}
          style={{
            width: `${thumb.width}px`,
            transform: `translateX(${thumb.x}px)`,
          }}
        />
      )}

      {options.map((option, index) => {
        const isActive = option.value === value;
        const activeBgClass = isActive
          ? variant === 'navy'
            ? 'bg-[var(--pd-color-navy)]'
            : variant === 'accent'
              ? 'bg-[var(--pd-color-accent)]'
              : 'bg-[var(--pd-color-surface-raised)]'
          : '';

        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            aria-pressed={isActive}
            disabled={option.disabled}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={`octo-press relative z-10 inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${
              compact ? 'min-h-11 px-3 text-xs sm:min-h-9' : 'min-h-11 px-3.5 text-xs sm:min-h-10 sm:text-sm'
            } ${isActive ? activeTextClass : idleTextClass} ${activeBgClass}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
