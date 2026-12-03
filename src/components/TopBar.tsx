import React from 'react';
import type { AppTab } from '../types/dhammapada.ts';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  dueCardsCount: number;
  onStartDailyReview: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'reader', label: '精读经文' },
  { id: 'grammar', label: '词典语法' },
  { id: 'flashcards', label: '单词卡片' },
  { id: 'progress', label: '学习进度' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  dueCardsCount,
  onStartDailyReview,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--paper-border)] bg-[var(--paper-bg)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('reader')}
          className="font-scripture-zh text-xl font-semibold tracking-[0.06em] text-[var(--ink)] whitespace-nowrap shrink-0 transition-colors hover:text-[var(--cinnabar)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinnabar)] rounded-sm"
        >
          法句精读
        </button>

        {/* Zone 2: 4 clean single-line text nav links */}
        <nav
          aria-label="主导航"
          className="flex items-center gap-5 sm:gap-8 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinnabar)] ${
                  isActive
                    ? 'text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--cinnabar)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onStartDailyReview}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--cinnabar)] px-4 py-2 text-xs sm:text-sm font-medium text-[#FBF9F4] whitespace-nowrap shrink-0 transition-colors hover:bg-[var(--cinnabar-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinnabar)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--paper-bg)]"
          >
            <span>今日复习</span>
            {dueCardsCount > 0 && (
              <span className="font-mono-num text-xs opacity-90">
                ({dueCardsCount})
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
