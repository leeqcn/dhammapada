import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Download,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { getTodayKey, useStudy } from '../context/StudyContext.tsx';
import { VAGGAS, findVaggaByVerse } from '../data/vaggas.ts';
import { getCardMasteryBucket } from '../lib/sm2.ts';

interface ProgressViewProps {
  onJumpToVerse: (verseNumber: number) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ onJumpToVerse }) => {
  const {
    profile,
    streakDays,
    todayStats,
    updateDailyGoal,
    exportProfileJson,
    importProfileJson,
    resetAllProgress,
  } = useStudy();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'overwrite'>('merge');
  const [backupFeedback, setBackupFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  const completedSet = useMemo(
    () => new Set(profile.completedVerses),
    [profile.completedVerses],
  );

  const totalCompleted = profile.completedVerses.length;
  const totalPct = Math.round((totalCompleted / 423) * 100);

  const cardBreakdown = useMemo(() => {
    let n = 0;
    let l = 0;
    let m = 0;
    for (const c of profile.flashcards) {
      const b = getCardMasteryBucket(c);
      if (b === 'new') n += 1;
      else if (b === 'learning') l += 1;
      else m += 1;
    }
    return { newCount: n, learningCount: l, masteredCount: m };
  }, [profile.flashcards]);

  // Build last 14 days activity history
  const last14Days = useMemo(() => {
    const arr: { dateKey: string; label: string; total: number; verses: number; reviews: number }[] = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = getTodayKey(d);
      const log = profile.studyLogByDate[key] ?? { verses: 0, reviews: 0 };
      arr.push({
        dateKey: key,
        label: `${d.getMonth() + 1}/${d.getDate()}`,
        verses: log.verses,
        reviews: log.reviews,
        total: log.verses * 2 + log.reviews,
      });
    }
    return arr;
  }, [profile.studyLogByDate]);

  const maxDayActivity = Math.max(4, ...last14Days.map((d) => d.total));

  const handleExport = () => {
    const json = exportProfileJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dhammapada-backup-${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupFeedback({
      ok: true,
      message: `已导出本地学习档案（dhammapada-backup-${getTodayKey()}.json）。`,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const result = importProfileJson(content, importMode);
      setBackupFeedback(result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-[1160px] px-5 py-10 sm:px-8 space-y-12">
      {/* Header */}
      <header className="space-y-2">
        <p className="text-xs tracking-[0.12em] text-[var(--ink-muted)]">
          个性化研读档案
        </p>
        <h1 className="font-scripture-zh text-3xl font-semibold text-[var(--ink)]">
          学习进度与本地数据备份
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          追踪全经 26 品 423 偈的精读轨迹、巴利词汇掌握度与每日修学节奏；所有数据均保存于您的浏览器本地，并支持随时导出 JSON 备份。
        </p>
      </header>

      {/* 4-Column Tabular KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-5 space-y-1.5">
          <p className="text-xs text-[var(--ink-muted)]">全经精读进度</p>
          <p className="font-mono-num text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
            {totalCompleted}
            <span className="text-sm font-normal text-[var(--ink-muted)]"> / 423 偈</span>
          </p>
          <p className="font-mono-num text-xs text-[var(--pine)]">覆盖率 {totalPct}%</p>
        </div>

        <div className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-5 space-y-1.5">
          <p className="text-xs text-[var(--ink-muted)]">巴利生词卡片</p>
          <p className="font-mono-num text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
            {profile.flashcards.length}
            <span className="text-sm font-normal text-[var(--ink-muted)]"> 张</span>
          </p>
          <p className="text-xs text-[var(--ink-secondary)] font-mono-num">
            已掌握 {cardBreakdown.masteredCount} · 学习中 {cardBreakdown.learningCount}
          </p>
        </div>

        <div className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-5 space-y-1.5">
          <p className="text-xs text-[var(--ink-muted)]">连续研读天数</p>
          <p className="font-mono-num text-2xl sm:text-3xl font-semibold text-[var(--cinnabar)]">
            {streakDays}
            <span className="text-sm font-normal text-[var(--ink-muted)]"> 天</span>
          </p>
          <p className="text-xs text-[var(--ink-secondary)] font-mono-num">
            书签 {profile.bookmarkedVerses.length} · 笔记 {Object.keys(profile.notesByVerse).length}
          </p>
        </div>

        <div className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-5 space-y-1.5">
          <p className="text-xs text-[var(--ink-muted)]">今日目标完成</p>
          <p className="font-mono-num text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
            {todayStats.verses}/{profile.dailyGoal.versesPerDay}
            <span className="text-sm font-normal text-[var(--ink-muted)]"> 偈</span>
          </p>
          <p className="font-mono-num text-xs text-[var(--bronze)]">
            复习词卡 {todayStats.reviews} / {profile.dailyGoal.cardsPerDay} 次
          </p>
        </div>
      </section>

      {/* 14-Day Cadence & Daily Goal Settings */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-scripture-zh text-lg font-semibold text-[var(--ink)]">
              近 14 日研读活跃记录
            </h2>
            <span className="text-xs text-[var(--ink-muted)]">
              高度代表当日精读偈颂与词卡复习量
            </span>
          </div>
          <div className="grid grid-cols-14 gap-1.5 items-end h-36 pt-4">
            {last14Days.map((day) => {
              const heightPct = day.total === 0 ? 6 : Math.max(14, Math.round((day.total / maxDayActivity) * 100));
              const isToday = day.dateKey === getTodayKey();
              return (
                <div
                  key={day.dateKey}
                  title={`${day.dateKey}: 精读 ${day.verses} 偈，复习 ${day.reviews} 次`}
                  className="flex flex-col items-center justify-end h-full gap-1.5"
                >
                  <div className="flex-1 w-full flex items-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-xs transition-all ${
                        day.total === 0
                          ? 'bg-[var(--paper-border)]/70'
                          : isToday
                            ? 'bg-[var(--cinnabar)]'
                            : 'bg-[var(--pine)]/75'
                      }`}
                    />
                  </div>
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Goal Controls */}
        <div className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h2 className="font-scripture-zh text-lg font-semibold text-[var(--ink)]">
              每日修学目标设定
            </h2>
            <label className="block space-y-1.5 text-xs">
              <div className="flex justify-between text-[var(--ink-secondary)]">
                <span>每日精读偈颂数</span>
                <span className="font-mono-num font-semibold text-[var(--ink)]">
                  {profile.dailyGoal.versesPerDay} 偈 / 天
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                value={profile.dailyGoal.versesPerDay}
                onChange={(e) =>
                  updateDailyGoal(Number(e.target.value), profile.dailyGoal.cardsPerDay)
                }
                className="w-full accent-[var(--cinnabar)]"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <div className="flex justify-between text-[var(--ink-secondary)]">
                <span>每日词卡复习量</span>
                <span className="font-mono-num font-semibold text-[var(--ink)]">
                  {profile.dailyGoal.cardsPerDay} 次 / 天
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={50}
                step={5}
                value={profile.dailyGoal.cardsPerDay}
                onChange={(e) =>
                  updateDailyGoal(profile.dailyGoal.versesPerDay, Number(e.target.value))
                }
                className="w-full accent-[var(--cinnabar)]"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => onJumpToVerse(profile.lastVerseNumber || 1)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--ink)] px-4 py-2.5 text-xs font-medium text-[#FBF9F4] hover:bg-[var(--ink-secondary)]"
          >
            <span>继续上次精读（Dhp {profile.lastVerseNumber || 1}）</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* 26-Vagga Full Scripture Mastery Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-scripture-zh text-2xl font-semibold text-[var(--ink)]">
            二十六品全经精读图谱
          </h2>
          <span className="text-xs text-[var(--ink-muted)]">
            点击任意品目直接续读该品下一首未完成偈颂
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {VAGGAS.map((v) => {
            let done = 0;
            let nextUnread = v.startVerse;
            let foundUnread = false;
            for (let n = v.startVerse; n <= v.endVerse; n++) {
              if (completedSet.has(n)) {
                done += 1;
              } else if (!foundUnread) {
                nextUnread = n;
                foundUnread = true;
              }
            }
            const pct = Math.round((done / v.verseCount) * 100);
            return (
              <button
                key={v.uid}
                type="button"
                onClick={() => onJumpToVerse(nextUnread)}
                className="group rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-4 text-left transition-colors hover:border-[var(--cinnabar)]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono-num text-xs text-[var(--ink-muted)] mr-2">
                      {String(v.vaggaNumber).padStart(2, '0')}
                    </span>
                    <span className="font-scripture-zh text-base font-medium text-[var(--ink)] group-hover:text-[var(--cinnabar)]">
                      {v.zhTitle}
                    </span>
                  </div>
                  <span
                    className={`font-mono-num text-xs shrink-0 ${
                      pct === 100 ? 'text-[var(--pine)] font-semibold' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {done}/{v.verseCount}
                  </span>
                </div>
                <p className="mt-0.5 font-pali text-xs text-[var(--ink-muted)] truncate">
                  {v.paliTitle} · Dhp {v.startVerse}–{v.endVerse}
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-surface)]">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full transition-all ${
                      pct === 100 ? 'bg-[var(--pine)]' : 'bg-[var(--cinnabar)]'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bookmarked Verses Quick Access */}
      {profile.bookmarkedVerses.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-scripture-zh text-xl font-semibold text-[var(--ink)]">
            已收藏书签偈颂（{profile.bookmarkedVerses.length}）
          </h2>
          <div className="flex flex-wrap gap-2">
            {profile.bookmarkedVerses.map((vNum) => {
              const vagga = findVaggaByVerse(vNum);
              return (
                <button
                  key={vNum}
                  type="button"
                  onClick={() => onJumpToVerse(vNum)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
                >
                  <Bookmark className="h-3 w-3 text-[var(--cinnabar)]" />
                  <span className="font-mono-num">Dhp {vNum}</span>
                  <span>· {vagga.zhTitle}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Local Data Backup & JSON Restore */}
      <section className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-scripture-zh text-xl font-semibold text-[var(--ink)]">
            本地数据治理与 JSON 备份恢复
          </h2>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            您的精读记录、书签、研读笔记与 SM-2 单词卡进度均自动保存在本地浏览器。更换设备或清理缓存前，请导出 JSON 文件妥善保存。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--cinnabar)] px-4 py-2.5 text-xs font-medium text-[#FBF9F4] whitespace-nowrap hover:bg-[var(--cinnabar-hover)]"
          >
            <Download className="h-4 w-4" />
            <span>导出 JSON 备份</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--paper-border)] bg-[var(--paper-bg)] px-3 py-1.5 text-xs">
            <span className="text-[var(--ink-muted)]">导入模式：</span>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'merge'}
                onChange={() => setImportMode('merge')}
                className="accent-[var(--cinnabar)]"
              />
              <span>智能合并</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer ml-2">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'overwrite'}
                onChange={() => setImportMode('overwrite')}
                className="accent-[var(--cinnabar)]"
              />
              <span>完全覆盖</span>
            </label>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ml-2 inline-flex items-center gap-1.5 rounded border border-[var(--paper-border-strong)] bg-[var(--paper-elevated)] px-3 py-1 font-medium text-[var(--ink)] hover:border-[var(--ink)]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>选择备份文件</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="ml-auto">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--paper-border)] px-3 py-2 text-xs text-[var(--ink-muted)] hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重置学习记录</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--cinnabar)]">确认清空全部本地记录？</span>
                <button
                  type="button"
                  onClick={() => {
                    resetAllProgress();
                    setConfirmReset(false);
                    setBackupFeedback({ ok: true, message: '已重置全部学习进度与初始词卡。' });
                  }}
                  className="rounded bg-[var(--cinnabar)] px-3 py-1.5 font-medium text-[#FBF9F4]"
                >
                  确认清空
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded border border-[var(--paper-border)] px-3 py-1.5 text-[var(--ink-secondary)]"
                >
                  取消
                </button>
              </div>
            )}
          </div>
        </div>

        {backupFeedback && (
          <div
            className={`flex items-center gap-2 rounded-md border px-4 py-2.5 text-xs ${
              backupFeedback.ok
                ? 'border-[var(--pine)]/30 bg-[var(--pine-wash)] text-[var(--pine)]'
                : 'border-[var(--cinnabar)]/30 bg-[var(--cinnabar-wash)] text-[var(--cinnabar)]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{backupFeedback.message}</span>
          </div>
        )}
      </section>
    </div>
  );
};
