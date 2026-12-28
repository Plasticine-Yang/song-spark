import { useEffect, useRef, useState } from 'react';
import type { DualStemAudioEngine } from './DualStemAudioEngine';
import { getAudioEngine } from './engineInstance';
import { findHoldingLineId, type TimedLine } from './loopMath';

/**
 * Subscribes to high-frequency engine playback ticks and only triggers a React
 * re-render when the active lyric line ID actually changes.
 */
export function useActiveLineId(
  lines: readonly TimedLine[],
  engine: DualStemAudioEngine = getAudioEngine(),
): string | null {
  const initial = findHoldingLineId(lines, engine.getCurrentTime(), null);
  const [activeLineId, setActiveLineId] = useState<string | null>(initial);
  const lastIdRef = useRef<string | null>(initial);

  useEffect(() => {
    lastIdRef.current = findHoldingLineId(lines, engine.getCurrentTime(), null);
    setActiveLineId(lastIdRef.current);

    const sync = (timeSec: number) => {
      const next = findHoldingLineId(lines, timeSec, lastIdRef.current);
      if (next !== lastIdRef.current) {
        lastIdRef.current = next;
        setActiveLineId(next);
      }
    };

    return engine.subscribeTime(sync);
  }, [lines, engine]);

  return activeLineId;
}
