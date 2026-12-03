import type { AudioSourceMode, VerseItem } from '../types/dhammapada.ts';

/**
 * Convert Pāli text with diacritics into a clear phonetic approximation
 * for browser Web Speech fallback when SC-Voice MP3 is unavailable or
 * when pronouncing an isolated word on click.
 */
function paliToSpeechText(pali: string): string {
  return pali
    .replace(/ṅ/g, 'ng')
    .replace(/ñ/g, 'ny')
    .replace(/[ṭ]/g, 't')
    .replace(/[ḍ]/g, 'd')
    .replace(/[ṇ]/g, 'n')
    .replace(/[ḷ]/g, 'l')
    .replace(/[ṁṃ]/g, 'm')
    .replace(/ā/g, 'aa')
    .replace(/ī/g, 'ee')
    .replace(/ū/g, 'oo')
    .replace(/c/g, 'ch');
}

export function speakPaliWordFallback(word: string, rate = 0.85): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(paliToSpeechText(word));
    // Prefer Indian English / Italian / Hindi voice if present for purer vowel values
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /en-IN|hi-IN/i.test(v.lang)) ||
      voices.find((v) => /it-IT|es-ES/i.test(v.lang)) ||
      voices.find((v) => /en/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    utter.lang = preferred?.lang || 'en-IN';
    utter.rate = Math.max(0.65, Math.min(1.4, rate));
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore browser speech errors gracefully
  }
}

export interface AudioPlaybackCallbacks {
  onSegmentChange?: (segmentId: string | null) => void;
  onSourceModeChange?: (mode: AudioSourceMode) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

/**
 * Sequential verse audio player:
 * 1. Fetches real SuttaCentral Voice (SC-Voice) MP3 segments via `/api/audio/:uid/:segmentId`.
 * 2. Seamlessly falls back to phonetic Pāli Web Speech if any segment fails or times out.
 */
export class PaliVerseAudioController {
  private audioEl: HTMLAudioElement | null = null;
  private runToken = 0;
  private paused = false;
  private rate = 1.0;

  setRate(newRate: number) {
    this.rate = newRate;
    if (this.audioEl) {
      this.audioEl.playbackRate = newRate;
    }
  }

  stop() {
    this.runToken += 1;
    this.paused = false;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  pause() {
    this.paused = true;
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
  }

  resume() {
    this.paused = false;
    if (this.audioEl) {
      void this.audioEl.play().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
  }

  isPaused(): boolean {
    return this.paused;
  }

  async playVerse(
    verse: VerseItem,
    callbacks: AudioPlaybackCallbacks = {},
  ): Promise<void> {
    this.stop();
    const myToken = this.runToken;
    const segments = verse.segments.filter((s) => s.pali.trim().length > 0);
    if (segments.length === 0) {
      callbacks.onEnd?.();
      return;
    }

    for (const seg of segments) {
      if (this.runToken !== myToken) return;
      callbacks.onSegmentChange?.(seg.segmentId);

      const url = `/api/audio/${encodeURIComponent(verse.vaggaUid)}/${encodeURIComponent(seg.segmentId)}`;
      const playedSc = await this.tryPlayMp3(url, myToken);

      if (this.runToken !== myToken) return;

      if (playedSc) {
        callbacks.onSourceModeChange?.('sc-voice');
      } else {
        callbacks.onSourceModeChange?.('speech-fallback');
        await this.playSpeechSegment(seg.pali, myToken);
      }
    }

    if (this.runToken === myToken) {
      callbacks.onSegmentChange?.(null);
      callbacks.onEnd?.();
    }
  }

  private tryPlayMp3(url: string, token: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.runToken !== token) {
        resolve(false);
        return;
      }

      const audio = new Audio(url);
      audio.playbackRate = this.rate;
      this.audioEl = audio;

      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        clearTimeout(timeoutId);
        resolve(ok);
      };

      const timeoutId = window.setTimeout(() => {
        audio.pause();
        done(false);
      }, 10000);

      audio.onended = () => done(true);
      audio.onerror = () => done(false);

      audio.play().catch(() => {
        done(false);
      });
    });
  }

  private playSpeechSegment(paliLine: string, token: number): Promise<void> {
    return new Promise((resolve) => {
      if (
        this.runToken !== token ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        resolve();
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(paliToSpeechText(paliLine));
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => /en-IN|hi-IN/i.test(v.lang)) ||
          voices.find((v) => /it-IT|es-ES/i.test(v.lang)) ||
          voices.find((v) => /en/i.test(v.lang));
        if (preferred) utter.voice = preferred;
        utter.lang = preferred?.lang || 'en-IN';
        utter.rate = Math.max(0.65, Math.min(1.4, this.rate * 0.88));
        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.speak(utter);
      } catch {
        resolve();
      }
    });
  }
}
