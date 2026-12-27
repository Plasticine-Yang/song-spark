// Real HTMLAudio + Web Audio 4-mode preview DSP + Kyoko TTS player + real MediaRecorder self-check.
import { RECIPE_SONG_PACK } from './data/recipe-song-pack.js';
import { state, emit } from './state.js';

class PrototypeAudioEngine {
  constructor() {
    this.audio = new Audio(RECIPE_SONG_PACK.audioUrl);
    this.audio.preload = 'metadata';
    this.audio.crossOrigin = 'anonymous';
    this._setPreservePitch(true);

    this.ttsAudio = new Audio();
    this.ttsAudio.preload = 'none';
    this.ttsAudio.addEventListener('ended', () => {
      state.ttsPlayingId = null;
      emit();
    });

    this.ctx = null;
    this.sourceNode = null;
    this.modeGains = null;
    this.activeRange = null; // { startSec, endSec, loop }
    this.rafId = null;

    // Self-check recording state
    this.mediaRecorder = null;
    this.mediaStream = null;
    this.recChunks = [];
    this.recBuffer = null;
    this.recMime = '';
    this.recAnchorTime = 0; // song time when recording started
    this.recPlaybackNodes = [];
    this.recStopTimer = null;

    this.audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        state.duration = this.audio.duration;
        emit();
      }
    });
    this.audio.addEventListener('play', () => {
      state.isPlaying = true;
      this._startTicker();
      emit();
    });
    this.audio.addEventListener('pause', () => {
      state.isPlaying = false;
      this._stopTicker();
      emit();
    });
    this.audio.addEventListener('ended', () => {
      if (this.activeRange?.loop) {
        this.audio.currentTime = this.activeRange.startSec;
        this.audio.play().catch(() => {});
        return;
      }
      state.isPlaying = false;
      this._stopTicker();
      emit();
    });
  }

  _setPreservePitch(on) {
    this.audio.preservesPitch = on;
    this.audio.mozPreservesPitch = on;
    this.audio.webkitPreservesPitch = on;
  }

  _setAudioSession(type) {
    try {
      if (navigator.audioSession && 'type' in navigator.audioSession) {
        navigator.audioSession.type = type;
      }
    } catch {
      // ignore unsupported browsers
    }
  }

  _ensureGraph() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.sourceNode = this.ctx.createMediaElementSource(this.audio);

    // Split stereo into L and R for prototype client-side Mid/Side preview DSP
    const splitter = this.ctx.createChannelSplitter(2);
    this.sourceNode.connect(splitter);

    // FULL stereo path
    const fullGain = this.ctx.createGain();
    fullGain.gain.value = 1;
    this.sourceNode.connect(fullGain);
    fullGain.connect(this.ctx.destination);

    // MID (L + R) * 0.5 vocal presence approximation
    const midSum = this.ctx.createGain();
    midSum.gain.value = 0.55;
    splitter.connect(midSum, 0);
    splitter.connect(midSum, 1);

    const vocalHp = this.ctx.createBiquadFilter();
    vocalHp.type = 'highpass';
    vocalHp.frequency.value = 210;
    const vocalLp = this.ctx.createBiquadFilter();
    vocalLp.type = 'lowpass';
    vocalLp.frequency.value = 5400;
    const vocalGain = this.ctx.createGain();
    vocalGain.gain.value = 0;

    midSum.connect(vocalHp);
    vocalHp.connect(vocalLp);
    vocalLp.connect(vocalGain);
    vocalGain.connect(this.ctx.destination);

    // SIDE (L - R) instrumental approximation + mono bass preservation (<150Hz)
    const invR = this.ctx.createGain();
    invR.gain.value = -1;
    splitter.connect(invR, 1);

    const sideBus = this.ctx.createGain();
    sideBus.gain.value = 0.9;
    splitter.connect(sideBus, 0);
    invR.connect(sideBus);

    const bassLp = this.ctx.createBiquadFilter();
    bassLp.type = 'lowpass';
    bassLp.frequency.value = 150;
    const bassGain = this.ctx.createGain();
    bassGain.gain.value = 0.85;
    midSum.connect(bassLp);
    bassLp.connect(bassGain);

    const instMix = this.ctx.createGain();
    instMix.gain.value = 0;
    sideBus.connect(instMix);
    bassGain.connect(instMix);
    instMix.connect(this.ctx.destination);

    this.modeGains = { fullGain, vocalGain, instMix };
    this._applyListeningMode(state.listeningMode, true);
  }

  _applyListeningMode(mode, instant = false) {
    if (!this.ctx || !this.modeGains) return;
    const t = this.ctx.currentTime;
    const targets = {
      full: [1, 0, 0],
      vocal: [0.06, 1.35, 0],
      guide: [0.36, 0.25, 0.82],
      inst: [0.03, 0, 1.05],
    }[mode] || [1, 0, 0];

    const nodes = [this.modeGains.fullGain, this.modeGains.vocalGain, this.modeGains.instMix];
    nodes.forEach((node, i) => {
      node.gain.cancelScheduledValues(t);
      if (instant) {
        node.gain.setValueAtTime(targets[i], t);
      } else {
        node.gain.setValueAtTime(node.gain.value, t);
        node.gain.linearRampToValueAtTime(targets[i], t + 0.04);
      }
    });
  }

  setListeningMode(mode) {
    state.listeningMode = mode;
    this._ensureGraph();
    this._applyListeningMode(mode);
    const names = { full: '完整原唱', vocal: '纯人声清唱', guide: '微原声导唱', inst: '纯伴奏验收' };
    emit(`监听模式切换为「${names[mode] || mode}」（原型实时模拟分轨）`);
  }

  setRate(rate) {
    state.playbackRate = rate;
    this.audio.playbackRate = rate;
    this._setPreservePitch(true);
    emit(`变速不变调：${rate}x`);
  }

  stopTts() {
    if (!this.ttsAudio.paused) this.ttsAudio.pause();
    if (state.ttsPlayingId) {
      state.ttsPlayingId = null;
      emit();
    }
  }

  playTts(exprId, url) {
    if (state.ttsPlayingId === exprId) {
      this.stopTts();
      return;
    }
    this.pause();
    this.stopSelfCheckPlayback();
    this.ttsAudio.src = url;
    this.ttsAudio.currentTime = 0;
    state.ttsPlayingId = exprId;
    emit('播放日常口语参考音（macOS Kyoko）');
    this.ttsAudio.play().catch(() => {
      state.ttsPlayingId = null;
      emit('参考音播放失败');
    });
  }

  async play() {
    this.stopTts();
    this.stopSelfCheckPlayback();
    this._setAudioSession('playback');
    this._ensureGraph();
    this.audio.playbackRate = state.playbackRate;
    try {
      await this.audio.play();
    } catch {
      emit('请先点击页面交互以启用音频播放');
    }
  }

  pause() {
    this.audio.pause();
  }

  togglePlay() {
    if (this.audio.paused) {
      this.play();
    } else {
      this.pause();
    }
  }

  seek(sec) {
    const clamped = Math.max(0, Math.min(sec, state.duration || 221.5));
    this.audio.currentTime = clamped;
    state.currentTime = clamped;
    emit();
  }

  playRange(startSec, endSec, loop = false, note = null) {
    this.activeRange = { startSec, endSec, loop };
    this.seek(startSec);
    if (note) emit(note);
    this.play();
  }

  setRange(startSec, endSec, loop = false) {
    this.activeRange = { startSec, endSec, loop };
  }

  clearRange() {
    this.activeRange = null;
  }

  _startTicker() {
    if (this.rafId) return;
    const tick = () => {
      if (this.audio.paused) {
        this.rafId = null;
        return;
      }
      const cur = this.audio.currentTime;
      state.currentTime = cur;
      if (this.activeRange && cur >= this.activeRange.endSec) {
        if (this.activeRange.loop) {
          this.audio.currentTime = this.activeRange.startSec;
          state.currentTime = this.activeRange.startSec;
        } else {
          this.audio.pause();
          this.rafId = null;
          emit();
          return;
        }
      }
      emit();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _stopTicker() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _pickMimeType() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = [
      'audio/mp4',
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
    ];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return '';
  }

  async startRecording(targetStartSec, targetEndSec, withBacking = true, targetLineId = null) {
    state.recordingError = null;
    this.stopSelfCheckPlayback();
    this.stopTts();

    if (!navigator.mediaDevices?.getUserMedia) {
      state.recordingError = '当前浏览器环境不支持麦克风录制（需 localhost 或 HTTPS）';
      emit(state.recordingError);
      return;
    }

    try {
      this._setAudioSession('play-and-record');
      this._ensureGraph();
      const useAec = !state.headphoneMode;
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: useAec,
          noiseSuppression: useAec,
          autoGainControl: useAec,
        },
      });
      this.recMime = this._pickMimeType();
      this.recChunks = [];
      this.mediaRecorder = this.recMime
        ? new MediaRecorder(this.mediaStream, { mimeType: this.recMime })
        : new MediaRecorder(this.mediaStream);

      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.recChunks.push(e.data);
      };

      this.mediaRecorder.onstop = async () => {
        const blob = new Blob(this.recChunks, { type: this.recMime || 'audio/webm' });
        this._cleanupStream();
        try {
          const arr = await blob.arrayBuffer();
          this._ensureGraph();
          this.recBuffer = await this.ctx.decodeAudioData(arr);
          state.hasRecording = true;
          state.recordingDuration = this.recBuffer.duration;
          state.recordingForLineId = targetLineId;
          emit(`自查录音已就绪（${this.recBuffer.duration.toFixed(1)}s），可点击对比回放`);
        } catch {
          state.recordingError = '录音解码失败，请重试';
          emit(state.recordingError);
        }
        state.isRecording = false;
        this._setAudioSession('playback');
        emit();
      };

      this.recAnchorTime = targetStartSec;
      this.mediaRecorder.start();
      state.isRecording = true;
      emit('正在录制本地自查音频（不上传）…');

      if (withBacking) {
        this.playRange(targetStartSec, targetEndSec, false);
        const durMs = Math.max(2000, ((targetEndSec - targetStartSec) / state.playbackRate) * 1000 + 600);
        this.recStopTimer = setTimeout(() => {
          if (state.isRecording) this.stopRecording();
        }, durMs);
      }
    } catch {
      this._cleanupStream();
      state.isRecording = false;
      state.recordingError = '未能获取麦克风权限，请在浏览器地址栏允许访问';
      emit(state.recordingError);
    }
  }

  stopRecording() {
    if (this.recStopTimer) {
      clearTimeout(this.recStopTimer);
      this.recStopTimer = null;
    }
    this.pause();
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
  }

  _cleanupStream() {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
  }

  stopSelfCheckPlayback() {
    for (const node of this.recPlaybackNodes) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    this.recPlaybackNodes = [];
    if (state.recordingPlaying) {
      state.recordingPlaying = null;
      emit();
    }
  }

  playSelfRecording(compareWithOriginal = false, rangeEndSec = null) {
    if (!this.recBuffer) return;
    this.stopSelfCheckPlayback();
    this.stopTts();
    this.pause();
    this._ensureGraph();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + 0.04;
    const offsetSec = state.recordingOffsetMs / 1000;

    const selfSource = this.ctx.createBufferSource();
    selfSource.buffer = this.recBuffer;
    const selfGain = this.ctx.createGain();
    selfGain.gain.value = compareWithOriginal ? 1.15 : 1.0;
    selfSource.connect(selfGain);
    selfGain.connect(this.ctx.destination);
    selfSource.start(Math.max(now, now + offsetSec));
    this.recPlaybackNodes.push(selfSource);

    if (compareWithOriginal) {
      const origEnd = rangeEndSec || this.recAnchorTime + this.recBuffer.duration;
      this.audio.playbackRate = 1.0;
      this.audio.currentTime = this.recAnchorTime;
      this.activeRange = { startSec: this.recAnchorTime, endSec: origEnd, loop: false };
      this._applyListeningMode('full', true);
      this.audio.play().catch(() => {});
      state.recordingPlaying = 'compare';
      emit(`对比叠听：原声 + 我的录音（偏移 ${state.recordingOffsetMs >= 0 ? '+' : ''}${state.recordingOffsetMs}ms）`);
    } else {
      state.recordingPlaying = 'self';
      emit('正在回放我的本地自查录音');
    }

    selfSource.onended = () => {
      if (state.recordingPlaying === 'compare') this.pause();
      state.recordingPlaying = null;
      emit();
    };
  }
}

export const audioEngine = new PrototypeAudioEngine();
