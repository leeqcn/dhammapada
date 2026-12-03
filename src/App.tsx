import React, { useCallback, useState } from 'react';
import { DictionaryGrammarView } from './components/DictionaryGrammarView.tsx';
import { FlashcardsView } from './components/FlashcardsView.tsx';
import { ProgressView } from './components/ProgressView.tsx';
import { ReaderView } from './components/ReaderView.tsx';
import { TopBar } from './components/TopBar.tsx';
import { StudyProvider, useStudy } from './context/StudyContext.tsx';
import type { AppTab } from './types/dhammapada.ts';

const StudioShell: React.FC = () => {
  const { dueCardsCount } = useStudy();
  const [activeTab, setActiveTab] = useState<AppTab>('reader');
  const [targetVerseJump, setTargetVerseJump] = useState<number | null>(null);
  const [dictionaryInitialWord, setDictionaryInitialWord] = useState<string | null>(null);
  const [flashcardInitialMode, setFlashcardInitialMode] = useState<'review' | 'manage'>('review');

  const handleJumpToVerse = useCallback((verseNumber: number) => {
    setTargetVerseJump(verseNumber);
    setActiveTab('reader');
  }, []);

  const handleOpenDictionaryWord = useCallback((word: string) => {
    setDictionaryInitialWord(word);
    setActiveTab('grammar');
  }, []);

  const handleStartDailyReview = useCallback(() => {
    setFlashcardInitialMode('review');
    setActiveTab('flashcards');
  }, []);

  return (
    <div className="min-h-screen bg-[var(--paper-bg)] text-[var(--ink)] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        dueCardsCount={dueCardsCount}
        onStartDailyReview={handleStartDailyReview}
      />

      <div className="flex-1">
        {activeTab === 'reader' && (
          <ReaderView
            targetVerseJump={targetVerseJump}
            onClearVerseJump={() => setTargetVerseJump(null)}
            onOpenDictionaryWord={handleOpenDictionaryWord}
          />
        )}

        {activeTab === 'grammar' && (
          <DictionaryGrammarView
            initialWord={dictionaryInitialWord}
            onClearInitialWord={() => setDictionaryInitialWord(null)}
            onJumpToVerse={handleJumpToVerse}
          />
        )}

        {activeTab === 'flashcards' && (
          <FlashcardsView
            initialMode={flashcardInitialMode}
            onJumpToVerse={handleJumpToVerse}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView onJumpToVerse={handleJumpToVerse} />
        )}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <StudyProvider>
      <StudioShell />
    </StudyProvider>
  );
}
