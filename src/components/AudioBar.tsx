import React from 'react';
import {
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import type { AudioSourceMode } from '../types/dhammapada.ts';

interface AudioBarProps {
  verseNumber: number;
  vaggaTitleZh: string;
  isPlaying: boolean;
  isLooping: boolean;
  playbackRate: number;
  sourceMode: AudioSourceMode;
  onTogglePlayPause: () => void;
  onPrevVerse: () => void;
  onNextVerse: () => void;
  onToggleLoop: () => void;
  onChangeRate: (rate: number) => void;
  onClose: () => void;
}

const RATES = [0.75, 1.0, 1.25];

export const AudioBar: React.FC<AudioBarProps> = ({
  verseNumber,
  vaggaTitleZh,
  isPlaying,
  isLooping,
  playbackRate,
  sourceMode,
  onTogglePlayPause,
  onPrevVerse,
  onNextVerse,
  onToggleLoop,
  onChangeRate,
  onClose,
}) => {
  const nextRate = () => {
    const idx = RATES.indexOf(playbackRate);
    const next = RATES[(idx + 1) % RATES.length];
    onChangeRate(next);
  };

  const sourceText =
    sourceMode === 'sc-voice'
      ? 'SC-Voice 开源巴利音源'
      : sourceMode === 'speech-fallback'
        ? '本地巴利音标朗读'
        : '准备播放';

  return (
    <div
      role="region"
      aria-label="巴利语语音播放控制栏"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--paper-border-strong)] bg-[var(--paper-elevated)]/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-3 sm:px-8">
        {/* Track Meta */}
        <div className="flex min-w-0 items-center gap-3">
          <Volume2 className="h-4 w-4 shrink-0 text-[var(--cinnabar)]" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[var(--ink)]">
              <span className="font-mono-num">Dhp {verseNumber}</span>
              <span className="mx-2 text-[var(--ink-muted)]">·</span>
              <span>{vaggaTitleZh}</span>
            </p>
            <p className="truncate text-xs text-[var(--ink-muted)]">
              {sourceText}
              {isLooping ? ' · 单偈复读中' : ''}
            </p>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrevVerse}
            aria-label="上一偈"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--paper-surface)] hover:text-[var(--ink)]"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? '暂停朗读' : '继续朗读'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--cinnabar)] text-[#FBF9F4] transition-colors hover:bg-[var(--cinnabar-hover)]"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px]" />
            )}
          </button>
          <button
            type="button"
            onClick={onNextVerse}
            aria-label="下一偈"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--paper-surface)] hover:text-[var(--ink)]"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        {/* Secondary Controls: Rate, Loop, Close */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={nextRate}
            title="切换朗读倍速"
            className="font-mono-num rounded-md border border-[var(--paper-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--ink)] hover:text-[var(--ink)] whitespace-nowrap"
          >
            {playbackRate.toFixed(2).replace(/\.00$/, '.0')}×
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            title={isLooping ? '取消单偈循环' : '开启单偈循环复读'}
            aria-label="单偈循环复读"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
              isLooping
                ? 'border-[var(--cinnabar)] bg-[var(--cinnabar-wash)] text-[var(--cinnabar)]'
                : 'border-[var(--paper-border)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭播放器"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--paper-surface)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
