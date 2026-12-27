import { resolveSongMediaUrl } from '../domain/assets';
import type { TransferableExpressionV1 } from '../domain/types';
import type { DualStemAudioEngine } from './DualStemAudioEngine';
import { getAudioEngine } from './engineInstance';

export type TtsStatus = 'idle' | 'loading' | 'playing' | 'error';

export interface TtsSnapshot {
  status: TtsStatus;
  activeKey: string | null;
  errorMessage: string | null;
}

export type TtsAudioHost = Pick<DualStemAudioEngine, 'registerExclusiveAudio' | 'claimAudioFocus'>;

export interface TtsPlayerOptions {
  engine?: TtsAudioHost;
  createAudio?: () => HTMLAudioElement;
}

type TtsListener = (snapshot: TtsSnapshot) => void;

const IDLE_SNAPSHOT: TtsSnapshot = {
  status: 'idle',
  activeKey: null,
  errorMessage: null,
};

export function makeTtsKey(songId: string, exprId: string): string {
  return `${songId}:${exprId}`;
}

export class TtsPlayer {
  private readonly engine: TtsAudioHost;
  private readonly createAudio: () => HTMLAudioElement;
  private readonly listeners = new Set<TtsListener>();

  private audio: HTMLAudioElement | null = null;
  private unregisterExclusive: (() => void) | null = null;
  private playToken = 0;
  private snapshot: TtsSnapshot = { ...IDLE_SNAPSHOT };

  constructor(options: TtsPlayerOptions = {}) {
    this.engine = options.engine ?? getAudioEngine();
    this.createAudio = options.createAudio ?? (() => new Audio());
    this.ensureRegistered();
  }

  private readonly handleExternalStop = (): void => {
    this.stop();
  };

  private ensureRegistered(): void {
    if (!this.unregisterExclusive) {
      this.unregisterExclusive = this.engine.registerExclusiveAudio('tts', this.handleExternalStop);
    }
  }

  private setSnapshot(next: TtsSnapshot): void {
    if (
      this.snapshot.status === next.status &&
      this.snapshot.activeKey === next.activeKey &&
      this.snapshot.errorMessage === next.errorMessage
    ) {
      return;
    }
    this.snapshot = next;
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  getSnapshot(): TtsSnapshot {
    return this.snapshot;
  }

  subscribe = (listener: TtsListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private teardownAudio(): void {
    const audio = this.audio;
    this.audio = null;
    if (!audio) {
      return;
    }
    audio.onended = null;
    audio.onerror = null;
    audio.onplaying = null;
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute('src');
      audio.load();
    } catch {
      // Ignore cleanup errors on mocked or detached audio elements
    }
  }

  stop(): void {
    this.playToken += 1;
    this.teardownAudio();
    this.setSnapshot({ ...IDLE_SNAPSHOT });
  }

  async play(
    songId: string,
    expr: Pick<TransferableExpressionV1, 'id' | 'ttsFile'>,
  ): Promise<void> {
    const key = makeTtsKey(songId, expr.id);
    this.teardownAudio();
    const token = ++this.playToken;

    let url: string;
    try {
      url = resolveSongMediaUrl(songId, expr.ttsFile);
    } catch {
      this.setSnapshot({
        status: 'error',
        activeKey: key,
        errorMessage: '口语参考音路径无效，无法播放。',
      });
      return;
    }

    this.ensureRegistered();
    this.engine.claimAudioFocus('tts');

    let audio: HTMLAudioElement;
    try {
      audio = this.createAudio();
    } catch {
      this.setSnapshot({
        status: 'error',
        activeKey: key,
        errorMessage: '当前环境不支持播放口语参考音。',
      });
      return;
    }

    this.audio = audio;
    this.setSnapshot({ status: 'loading', activeKey: key, errorMessage: null });

    audio.onplaying = () => {
      if (token !== this.playToken) {
        return;
      }
      this.setSnapshot({ status: 'playing', activeKey: key, errorMessage: null });
    };

    audio.onended = () => {
      if (token !== this.playToken) {
        return;
      }
      this.teardownAudio();
      this.setSnapshot({ ...IDLE_SNAPSHOT });
    };

    audio.onerror = () => {
      if (token !== this.playToken) {
        return;
      }
      this.teardownAudio();
      this.setSnapshot({
        status: 'error',
        activeKey: key,
        errorMessage: '口语参考音加载失败，请确认已同步音频资源（pnpm sync:media）。',
      });
    };

    audio.src = url;

    try {
      await audio.play();
      if (token === this.playToken) {
        this.setSnapshot({ status: 'playing', activeKey: key, errorMessage: null });
      }
    } catch {
      if (token !== this.playToken) {
        return;
      }
      this.teardownAudio();
      this.setSnapshot({
        status: 'error',
        activeKey: key,
        errorMessage: '口语参考音暂时无法播放，请确认音频资源已就绪后重试。',
      });
    }
  }

  async toggle(
    songId: string,
    expr: Pick<TransferableExpressionV1, 'id' | 'ttsFile'>,
  ): Promise<void> {
    const key = makeTtsKey(songId, expr.id);
    if (
      this.snapshot.activeKey === key &&
      (this.snapshot.status === 'playing' || this.snapshot.status === 'loading')
    ) {
      this.stop();
      return;
    }
    await this.play(songId, expr);
  }

  dispose(): void {
    this.stop();
    this.unregisterExclusive?.();
    this.unregisterExclusive = null;
    this.listeners.clear();
  }
}

let singleton: TtsPlayer | null = null;

export function getTtsPlayer(): TtsPlayer {
  if (!singleton) {
    singleton = new TtsPlayer({ engine: getAudioEngine() });
  }
  return singleton;
}
