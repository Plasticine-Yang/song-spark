import { DualStemAudioEngine } from './DualStemAudioEngine';

let singleton: DualStemAudioEngine | null = null;

export function getAudioEngine(): DualStemAudioEngine {
  if (!singleton) {
    singleton = new DualStemAudioEngine();
  }
  return singleton;
}
