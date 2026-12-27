declare module 'signalsmith-stretch' {
  export interface SignalsmithStretchScheduleOptions {
    active?: boolean;
    input?: number;
    output?: number;
    outputTime?: number;
    rate?: number;
    semitones?: number;
    tonalityHz?: number;
    formantSemitones?: number;
    formantCompensation?: boolean;
    formantBaseHz?: number;
    loopStart?: number;
    loopEnd?: number;
  }

  export interface SignalsmithStretchConfigureOptions {
    preset?: 'default' | 'cheaper';
    blockMs?: number;
    intervalMs?: number;
    splitComputation?: boolean;
  }

  export interface SignalsmithStretchNode extends AudioWorkletNode {
    inputTime: number;
    configure(config: SignalsmithStretchConfigureOptions): Promise<void>;
    latency(): Promise<number>;
    schedule(
      options: SignalsmithStretchScheduleOptions,
      adjustPrevious?: boolean,
    ): Promise<SignalsmithStretchScheduleOptions>;
    start(
      when?: number | SignalsmithStretchScheduleOptions,
      offset?: number,
      duration?: number,
      rate?: number,
      semitones?: number,
    ): Promise<SignalsmithStretchScheduleOptions>;
    stop(when?: number): Promise<SignalsmithStretchScheduleOptions>;
    setUpdateInterval(seconds: number, callback?: (inputTime: number) => void): Promise<void>;
    addBuffers(sampleBuffers: Float32Array[] | Float32Array): Promise<number>;
    dropBuffers(toSeconds?: number): Promise<{ start: number; end: number }>;
  }

  export default function SignalsmithStretch(
    audioContext: AudioContext,
    options?: AudioWorkletNodeOptions,
  ): Promise<SignalsmithStretchNode>;
}
