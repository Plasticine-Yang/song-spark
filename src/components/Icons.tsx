export interface IconProps {
  className?: string;
}

const baseProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function IconPlay({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M7 5.2v13.6a1 1 0 0 0 1.52.85l10.68-6.8a1 1 0 0 0 0-1.7L8.52 4.35A1 1 0 0 0 7 5.2Z" />
    </svg>
  );
}

export function IconPause({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <rect x="6" y="4.5" width="4.5" height="15" rx="1.5" />
      <rect x="13.5" y="4.5" width="4.5" height="15" rx="1.5" />
    </svg>
  );
}

export function IconStop({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <rect x="6" y="6" width="12" height="12" rx="2.5" />
    </svg>
  );
}

export function IconBookmark({
  className = 'h-4 w-4',
  filled = false,
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      {...baseProps}
      fill={filled ? 'currentColor' : 'none'}
      className={className}
    >
      <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.2a.5.5 0 0 1-.8.4L12 15.8l-5.7 4.3a.5.5 0 0 1-.8-.4V5.5a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

export function IconArrowLeft({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

export function IconArrowRight({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export function IconCheck({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2.4} className={className}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function IconClose({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </svg>
  );
}

export function IconList({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M8 6h12" />
      <path d="M8 12h12" />
      <path d="M8 18h12" />
      <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconAward({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="12" cy="9" r="5" />
      <path d="m8.8 13.2-1.3 6.3 4.5-2.3 4.5 2.3-1.3-6.3" />
    </svg>
  );
}

export function IconVolume({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.8a9 9 0 0 1 0 12.4" />
    </svg>
  );
}

export function IconHeadphones({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="13" width="4" height="6.5" rx="2" />
      <rect x="17" y="13" width="4" height="6.5" rx="2" />
    </svg>
  );
}

export function IconSpeaker({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="5" y="3.5" width="14" height="17" rx="3" />
      <circle cx="12" cy="14" r="3.5" />
      <circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconMic({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="9" y="3.5" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
      <path d="M12 18v3" />
      <path d="M8.5 21h7" />
    </svg>
  );
}

export function IconSparkles({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18.2l-1.8-5.6L4.5 10.8 10.2 9 12 3.5Z" />
      <path d="M19 4v3" />
      <path d="M17.5 5.5h3" />
    </svg>
  );
}

export function IconClock({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function IconLoader({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={`animate-spin ${className}`}>
      <path d="M12 3a9 9 0 0 1 9 9" />
    </svg>
  );
}

export function IconChevronDown({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function IconChevronUp({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="m18 15-6-6-6 6" />
    </svg>
  );
}

export function IconSliders({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M4 6h9" />
      <path d="M17 6h3" />
      <circle cx="15" cy="6" r="2" />
      <path d="M4 12h3" />
      <path d="M11 12h9" />
      <circle cx="9" cy="12" r="2" />
      <path d="M4 18h11" />
      <path d="M19 18h1" />
      <circle cx="17" cy="18" r="2" />
    </svg>
  );
}

export function IconDownload({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M5 19.5h14" />
    </svg>
  );
}

export function IconUpload({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 15V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M5 19.5h14" />
    </svg>
  );
}

/**
 * Brand mark matching public/favicon.svg (vinyl disc with four-point coral spark).
 */
export function OctopotBrandMark({ className = 'h-9 w-9' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <circle cx="32" cy="32" r="30" fill="var(--pd-color-navy)" />
      <circle
        cx="32"
        cy="32"
        r="23.5"
        stroke="var(--pd-color-accent-ink)"
        strokeOpacity="0.18"
        strokeWidth="2"
      />
      <path
        d="M16 17a22 22 0 0 1 20-8"
        stroke="var(--pd-color-accent-ink)"
        strokeOpacity="0.42"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="14" fill="var(--pd-color-coral)" />
      <path
        d="M32 22.5l2.3 7.2 7.2 2.3-7.2 2.3L32 41.5l-2.3-7.2-7.2-2.3 7.2-2.3L32 22.5Z"
        fill="var(--pd-color-accent-ink)"
      />
      <circle cx="32" cy="32" r="2.6" fill="var(--pd-color-navy)" />
    </svg>
  );
}

/**
 * Tactile stoneware vinyl disc illustration for the catalog navy promo banner,
 * echoing Octopot's glossy plate artwork motif.
 */
export function OctopotSoundDisc({ className = 'h-32 w-32' }: IconProps) {
  return (
    <svg viewBox="0 0 140 140" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="70" cy="118" rx="46" ry="9" fill="var(--pd-color-navy)" opacity="0.45" />
      <g transform="rotate(-10 70 68)">
        <circle cx="70" cy="68" r="52" fill="var(--pd-color-surface)" opacity="0.14" />
        <circle cx="70" cy="68" r="46" fill="var(--pd-color-navy-soft)" stroke="var(--pd-color-coral)" strokeOpacity="0.35" strokeWidth="1.5" />
        <circle cx="70" cy="68" r="38" stroke="var(--pd-color-accent-ink)" strokeOpacity="0.16" strokeWidth="1.2" />
        <circle cx="70" cy="68" r="30" stroke="var(--pd-color-accent-ink)" strokeOpacity="0.14" strokeWidth="1.2" />
        <circle cx="70" cy="68" r="22" fill="var(--pd-color-coral)" />
        <circle cx="70" cy="68" r="16" fill="var(--pd-color-accent)" opacity="0.45" />
        <circle cx="64" cy="61" r="6" fill="var(--pd-color-accent-ink)" opacity="0.22" />
        <circle cx="70" cy="68" r="5.5" fill="var(--pd-color-navy)" />
        <path
          d="M96 34c8 6 13 15 15 25"
          stroke="var(--pd-color-accent-ink)"
          strokeOpacity="0.38"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
