import { describe, expect, it } from 'vitest';
import { createSyntheticDualStemWavBuffers, createSyntheticWavBuffer } from '../syntheticWav';

describe('syntheticWav', () => {
  it('generates a valid 16-bit PCM RIFF/WAVE ArrayBuffer with expected header and length', () => {
    const buffer = createSyntheticWavBuffer({
      durationSec: 0.5,
      sampleRate: 8000,
      channels: 1,
      frequencyHz: 440,
      amplitude: 0.2,
    });
    const view = new DataView(buffer);
    const ascii = (offset: number, length: number) =>
      String.fromCharCode(...new Uint8Array(buffer, offset, length));

    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(12, 4)).toBe('fmt ');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint16(34, true)).toBe(16); // bits per sample
    expect(ascii(36, 4)).toBe('data');
    const dataBytes = view.getUint32(40, true);
    expect(dataBytes).toBe(4000 * 2);
    expect(buffer.byteLength).toBe(44 + dataBytes);
  });

  it('creates strictly equal-length vocal and instrumental stem WAV buffers', () => {
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 1.0, sampleRate: 8000 });
    expect(vocal.byteLength).toBe(inst.byteLength);
    expect(vocal.byteLength).toBeGreaterThan(44);
  });
});
