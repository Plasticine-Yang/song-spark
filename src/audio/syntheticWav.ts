export interface SyntheticWavOptions {
  durationSec?: number;
  sampleRate?: number;
  channels?: 1 | 2;
  frequencyHz?: number;
  amplitude?: number;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function createSyntheticWavBuffer(options: SyntheticWavOptions = {}): ArrayBuffer {
  const durationSec = Math.max(0.05, options.durationSec ?? 2.0);
  const sampleRate = Math.max(8000, Math.round(options.sampleRate ?? 8000));
  const channels = options.channels ?? 1;
  const frequencyHz = options.frequencyHz ?? 440;
  const amplitude = Math.max(0, Math.min(0.95, options.amplitude ?? 0.25));

  const frameCount = Math.max(1, Math.round(durationSec * sampleRate));
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');

  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample

  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let frame = 0; frame < frameCount; frame += 1) {
    const t = frame / sampleRate;
    const envelope = Math.min(1, frame / 64, (frameCount - 1 - frame) / 64);
    const sample = Math.sin(2 * Math.PI * frequencyHz * t) * amplitude * Math.max(0, envelope);
    const int16 = Math.round(sample * 32767);
    for (let ch = 0; ch < channels; ch += 1) {
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return buffer;
}

export function createSyntheticDualStemWavBuffers(
  options: Omit<SyntheticWavOptions, 'frequencyHz'> = {},
): { vocal: ArrayBuffer; inst: ArrayBuffer } {
  const durationSec = options.durationSec ?? 2.0;
  const sampleRate = options.sampleRate ?? 8000;
  const channels = options.channels ?? 1;
  const amplitude = options.amplitude ?? 0.2;

  return {
    vocal: createSyntheticWavBuffer({
      durationSec,
      sampleRate,
      channels,
      frequencyHz: 523.25, // C5
      amplitude,
    }),
    inst: createSyntheticWavBuffer({
      durationSec,
      sampleRate,
      channels,
      frequencyHz: 261.63, // C4
      amplitude,
    }),
  };
}
