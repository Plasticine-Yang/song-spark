import { useEffect, useRef, useState } from 'react';
import type { DualStemAudioEngine } from './DualStemAudioEngine';
import { getAudioEngine } from './engineInstance';
import { findActiveLineId, type TimedLine } from './loopMath';

/**
 * Subscribes to high-frequency engine playback ticks and only triggers a React
 * re-render when the active lyric line ID actually changes.
 */
export function useActiveLineId(
  lines: readonly TimedLine[],
  engine: DualStemAudioEngine = getAudioEngine(),
): string | null {
  const initial = findActiveLineId(lines, engine.getCurrentTime());
  const [activeLineId, setActiveLineId] = useState<string | null>(initial);
  const lastIdRef = useRef<string | null>(initial);

  useEffect(() => {
    const sync = (timeSec: number) => {
      const next = findActiveLineId(lines, timeSec);
      if (next !== lastIdRef.current) {
        lastIdRef.current = next;
        setActiveLineId(next);
      }
    };

    sync(engine.getCurrentTime());
    return engine.subscribeTime(sync);
  }, [lines, engine]);

  return activeLineId;
}
