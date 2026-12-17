import {
  ArrowLeft,
  Database,
  Flame,
  Gauge,
  Keyboard,
  Skull,
  Terminal,
  Timer,
  Workflow,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HUB_FROM_TRAINER_HREF } from '../shared/routes';
import { BankManagerView } from './components/BankManagerView';
import { ChallengesView } from './components/ChallengesView';
import { DashboardView } from './components/DashboardView';
import { DrillView, type DrillFilter } from './components/DrillView';
import { GraveyardView } from './components/GraveyardView';
import { MockExamView } from './components/MockExamView';
import { ShortcutsDialog } from './components/ShortcutsDialog';
import { SEEDED_QUESTIONS } from './data/questions';
import { shouldIgnoreShortcut } from './lib/keyboard';
import {
  computeDomainReadiness,
  computeOverallReadiness,
  createInitialProgress,
  getCorruptBackupKey,
  loadProgress,
  recordAnswer,
  recordMockExamCompletion,
  saveProgress,
  STORAGE_KEY,
  touchDailyStreak,
} from './lib/storage';
import type { ActiveMockSession, AppView, MockExamResult, Question, UserProgress } from './types';

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Mastery Dashboard | ZEEBE.DRILL C8.8',
  drill: 'Endless Drill | ZEEBE.DRILL C8.8',
  mock: '60-Q Mock Exam | ZEEBE.DRILL C8.8',
  challenges: 'BPMN & FEEL Labs | ZEEBE.DRILL C8.8',
  graveyard: 'Mistake Graveyard | ZEEBE.DRILL C8.8',
  bank: 'Question Bank | ZEEBE.DRILL C8.8',
};

const VALID_VIEWS = new Set<AppView>(['dashboard', 'drill', 'mock', 'challenges', 'graveyard', 'bank']);

function readInitialView(): AppView {
  if (typeof window === 'undefined') return 'dashboard';
  const param = new URLSearchParams(window.location.search).get('view') as AppView | null;
  return param && VALID_VIEWS.has(param) ? param : 'dashboard';
}

export function App() {
  const [view, setView] = useState<AppView>(readInitialView);
  const [drillFilter, setDrillFilter] = useState<DrillFilter>('all');
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [backupKey, setBackupKey] = useState(getCorruptBackupKey);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const gPrefixRef = useRef<number>(0);
  const fromOtherTabRef = useRef<UserProgress | null>(null);

  // Persist to localStorage on every progress change
  useEffect(() => {
    // Writing back what another tab just saved could overwrite its next answer.
    if (progress !== fromOtherTabRef.current) saveProgress(progress);
  }, [progress]);

  // Another tab wrote: take its state instead of overwriting it with ours on the next answer
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      const next = loadProgress();
      fromOtherTabRef.current = next;
      setProgress(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Update document title on view switch (Modern Web Guidance accessibility)
  useEffect(() => {
    document.title = VIEW_TITLES[view];
  }, [view]);

  const allQuestions = useMemo(() => {
    const customIds = new Set(progress.customQuestions.map((q) => q.id));
    return [
      ...progress.customQuestions,
      ...SEEDED_QUESTIONS.filter((q) => !customIds.has(q.id)),
    ];
  }, [progress.customQuestions]);

  const questionsById = useMemo(
    () => new Map(allQuestions.map((q) => [q.id, q])),
    [allQuestions]
  );

  const domainStats = useMemo(
    () => computeDomainReadiness(allQuestions, progress),
    [allQuestions, progress]
  );

  const readiness = useMemo(
    () => computeOverallReadiness(domainStats, progress),
    [domainStats, progress]
  );

  const activeGraveyardCount = useMemo(
    () =>
      Object.values(progress.graveyard).filter(
        (g) => !g.graduated && questionsById.has(g.questionId)
      ).length,
    [progress.graveyard, questionsById]
  );

  // Global keyboard shortcuts: ? / Cmd+K (cheatsheet), g + 1..6 (navigate views)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const openDialog = document.querySelector('dialog[open]');
      const isShortcutsToggle =
        e.key === '?' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k');

      if (isShortcutsToggle) {
        // Allow toggling ShortcutsDialog itself, but never open it over another open modal (e.g., Submit Exam confirm)
        if (!shortcutsOpen && openDialog !== null) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (shouldIgnoreShortcut(e)) return;

      const now = Date.now();
      if (e.key.toLowerCase() === 'g') {
        gPrefixRef.current = now;
        return;
      }

      if (now - gPrefixRef.current < 900) {
        const navMap: Record<string, AppView> = {
          '1': 'dashboard',
          '2': 'drill',
          '3': 'mock',
          '4': 'challenges',
          '5': 'graveyard',
          '6': 'bank',
        };
        if (e.key in navMap) {
          e.preventDefault();
          e.stopImmediatePropagation();
          gPrefixRef.current = 0;
          setView(navMap[e.key]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutsOpen]);

  const handleDrillAnswer = useCallback((questionId: string, isCorrect: boolean) => {
    setProgress((prev) => recordAnswer(prev, questionId, isCorrect));
  }, []);

  const handleUpdateActiveMock = useCallback((session: ActiveMockSession | null) => {
    setProgress((prev) => ({ ...prev, activeMock: session }));
  }, []);

  const handleCompleteMock = useCallback(
    (result: MockExamResult) => {
      setProgress((prev) => recordMockExamCompletion(prev, result, questionsById));
    },
    [questionsById]
  );

  const handleCompleteBpmn = useCallback((id: string) => {
    setProgress((prev) => {
      if (prev.completedChallenges.bpmn.includes(id)) return prev;
      return {
        ...prev,
        completedChallenges: {
          ...prev.completedChallenges,
          bpmn: [...prev.completedChallenges.bpmn, id],
        },
        streak: touchDailyStreak(prev),
      };
    });
  }, []);

  const handleCompleteFeel = useCallback((id: string) => {
    setProgress((prev) => {
      if (prev.completedChallenges.feel.includes(id)) return prev;
      return {
        ...prev,
        completedChallenges: {
          ...prev.completedChallenges,
          feel: [...prev.completedChallenges.feel, id],
        },
        streak: touchDailyStreak(prev),
      };
    });
  }, []);

  const handleReburyQuestion = useCallback((questionId: string) => {
    setProgress((prev) => {
      const existing = prev.graveyard[questionId];
      if (!existing) return prev;
      return {
        ...prev,
        graveyard: {
          ...prev.graveyard,
          [questionId]: {
            ...existing,
            consecutiveCorrect: 0,
            graduated: false,
            nextReviewAt: Date.now(),
          },
        },
      };
    });
  }, []);

  const handleAddCustomQuestions = useCallback((qs: Question[]) => {
    setProgress((prev) => {
      const map = new Map(prev.customQuestions.map((q) => [q.id, q]));
      for (const q of qs) map.set(q.id, q);
      return { ...prev, customQuestions: Array.from(map.values()) };
    });
  }, []);

  const handleRemoveCustomQuestion = useCallback((id: string) => {
    const isSeeded = SEEDED_QUESTIONS.some((q) => q.id === id);
    setProgress((prev) => {
      const nextCustom = prev.customQuestions.filter((q) => q.id !== id);
      if (isSeeded) {
        return { ...prev, customQuestions: nextCustom };
      }

      // Clean up orphaned graveyard/stat/activeMock references for non-seeded custom questions
      const nextGraveyard = { ...prev.graveyard };
      delete nextGraveyard[id];
      const nextStats = { ...prev.statsByQuestion };
      delete nextStats[id];

      let nextActiveMock = prev.activeMock;
      if (nextActiveMock && nextActiveMock.questionIds.includes(id)) {
        const remainingIds = nextActiveMock.questionIds.filter((qId) => qId !== id);
        if (remainingIds.length === 0) {
          nextActiveMock = null;
        } else {
          const nextAnswers = { ...nextActiveMock.answers };
          delete nextAnswers[id];
          nextActiveMock = {
            ...nextActiveMock,
            questionIds: remainingIds,
            answers: nextAnswers,
            flaggedIds: nextActiveMock.flaggedIds.filter((qId) => qId !== id),
            currentIndex: Math.min(nextActiveMock.currentIndex, remainingIds.length - 1),
          };
        }
      }

      return {
        ...prev,
        customQuestions: nextCustom,
        graveyard: nextGraveyard,
        statsByQuestion: nextStats,
        activeMock: nextActiveMock,
      };
    });
  }, []);

  const handleLaunchDrill = useCallback((filter: DrillFilter) => {
    setDrillFilter(filter);
    setView('drill');
  }, []);

  const navItems: {
    id: AppView;
    label: string;
    hotkey: string;
    icon: typeof Gauge;
    badge?: number | string;
    badgeTone?: 'rose' | 'cyan';
  }[] = [
    { id: 'dashboard', label: 'Mastery', hotkey: 'g 1', icon: Gauge },
    { id: 'drill', label: 'Drill', hotkey: 'g 2', icon: Zap },
    {
      id: 'mock',
      label: 'Mock Exam',
      hotkey: 'g 3',
      icon: Timer,
      badge: progress.activeMock ? 'LIVE' : undefined,
      badgeTone: 'cyan',
    },
    { id: 'challenges', label: 'BPMN & FEEL', hotkey: 'g 4', icon: Workflow },
    {
      id: 'graveyard',
      label: 'Graveyard',
      hotkey: 'g 5',
      icon: Skull,
      badge: activeGraveyardCount > 0 ? activeGraveyardCount : undefined,
      badgeTone: 'rose',
    },
    {
      id: 'bank',
      label: 'Bank',
      hotkey: 'g 6',
      icon: Database,
      badge: allQuestions.length,
    },
  ];

  return (
    <div className="min-h-dvh text-zinc-100 flex flex-col">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Top Terminal Chrome Header */}
      <header className="sticky top-0 z-30 border-b border-[#7BC0C9]/20 bg-[#1E3133]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={HUB_FROM_TRAINER_HREF}
              title="Zurück zur Trainer-Auswahl"
              aria-label="Zurück zur Trainer-Auswahl"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#7BC0C9]/25 bg-[#253B3E]/80 hover:bg-[#2E484C] hover:border-[#67EBFC]/45 text-xs font-mono text-[#B6CCCF] hover:text-[#EEF6F7] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Hub</span>
            </a>

            <button
              type="button"
              onClick={() => setView('dashboard')}
              className="flex items-center gap-3 text-left cursor-pointer group shrink-0"
            >
              <div className="w-8 h-8 rounded-lg border border-[#67EBFC]/45 bg-gradient-to-br from-[#67EBFC]/25 to-[#7BC0C9]/15 flex items-center justify-center text-[#67EBFC] shadow-[0_0_20px_-4px_rgba(103,235,252,0.5)]">
                <Terminal className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="leading-none">
                <div className="font-mono text-xs font-bold tracking-[0.14em] text-[#EEF6F7] group-hover:text-[#67EBFC] transition-colors">
                  ZEEBE.DRILL
                </div>
                <div className="font-mono text-[10px] tracking-wider text-[#8EA6A9] mt-1">
                  C8.8-CP-DV · LOCAL
                </div>
              </div>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Primary" className="flex items-center gap-1.5 overflow-x-auto py-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#4F6163]/55 text-[#EEF6F7] border border-[#7BC0C9]/40 shadow-[inset_0_1px_0_rgba(103,235,252,0.16)]'
                      : 'text-[#B6CCCF] hover:text-[#EEF6F7] hover:bg-[#4F6163]/30 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 leading-none rounded-full ${
                        item.badgeTone === 'rose'
                          ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                          : item.badgeTone === 'cyan'
                            ? 'bg-[#67EBFC]/20 text-[#67EBFC] border border-[#67EBFC]/40'
                            : 'bg-[#4F6163]/60 text-[#D4E6E8]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Status + Shortcut Dialog Trigger */}
          <div className="hidden sm:flex items-center gap-2.5 shrink-0">
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#7BC0C9]/25 bg-[#253B3E] font-mono text-[11px] text-[#B6CCCF]"
              aria-label={`Daily streak ${progress.streak.currentDays} days`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span className="text-[#EEF6F7] font-semibold">{progress.streak.currentDays}d</span>
            </div>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Open keyboard shortcuts reference"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#7BC0C9]/25 bg-[#253B3E] hover:bg-[#2E484C] text-xs font-mono text-[#B6CCCF] hover:text-[#EEF6F7] transition-colors cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
              <kbd>?</kbd>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        {backupKey && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-amber-300/40 bg-amber-300/10 p-4 text-sm text-amber-100"
          >
            <p className="min-w-0 break-words">
              Stored progress was unreadable, so you are starting fresh. The old data is kept in localStorage under{' '}
              <code>{backupKey}</code>.
            </p>
            <button
              type="button"
              onClick={() => setBackupKey(null)}
              className="shrink-0 px-3 py-2 rounded-lg border border-amber-300/40 text-xs font-mono hover:bg-white/5 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {view === 'dashboard' && (
          <DashboardView
            totalQuestions={allQuestions.length}
            activeGraveyardCount={activeGraveyardCount}
            progress={progress}
            domainStats={domainStats}
            readiness={readiness}
            onNavigate={setView}
            onLaunchDrill={handleLaunchDrill}
            onImportProgress={(imported) => setProgress(imported)}
            onResetProgress={() => setProgress(createInitialProgress())}
          />
        )}

        {view === 'drill' && (
          <DrillView
            questions={allQuestions}
            progress={progress}
            weakestDomains={readiness.weakestDomains}
            filter={drillFilter}
            onFilterChange={setDrillFilter}
            onAnswer={handleDrillAnswer}
          />
        )}

        {view === 'mock' && (
          <MockExamView
            questions={allQuestions}
            progress={progress}
            onUpdateActiveMock={handleUpdateActiveMock}
            onCompleteMock={handleCompleteMock}
          />
        )}

        {view === 'challenges' && (
          <ChallengesView
            completedBpmn={progress.completedChallenges.bpmn}
            completedFeel={progress.completedChallenges.feel}
            onCompleteBpmn={handleCompleteBpmn}
            onCompleteFeel={handleCompleteFeel}
          />
        )}

        {view === 'graveyard' && (
          <GraveyardView
            questions={allQuestions}
            progress={progress}
            onStartGraveyardDrill={() => handleLaunchDrill('graveyard')}
            onReburyQuestion={handleReburyQuestion}
          />
        )}

        {view === 'bank' && (
          <BankManagerView
            allQuestions={allQuestions}
            seededQuestions={SEEDED_QUESTIONS}
            customQuestions={progress.customQuestions}
            onAddCustomQuestions={handleAddCustomQuestions}
            onRemoveCustomQuestion={handleRemoveCustomQuestion}
          />
        )}
      </main>

      <footer className="border-t border-[#7BC0C9]/15 py-4 px-4 text-center text-[11px] font-mono text-[#8EA6A9]">
        ZEEBE.DRILL · Camunda 8.8 Certified Professional – Developer Prep · 100% Local-First · Press <kbd>?</kbd> for shortcuts
      </footer>

      <ShortcutsDialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}

export default App;
