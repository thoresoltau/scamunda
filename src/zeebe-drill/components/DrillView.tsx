import {
  AlertOctagon,
  CheckCircle2,
  ChevronRight,
  Eye,
  Flame,
  Shuffle,
  Skull,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { shouldIgnoreShortcut } from '../lib/keyboard';
import {
  DOMAINS,
  DOMAIN_MAP,
  type DomainId,
  type Question,
  type UserProgress,
} from '../types';
import { CodeBlock } from './CodeBlock';

export type DrillFilter =
  | 'all'
  | 'weakest'
  | 'graveyard'
  | 'brutal'
  | 'boss'
  | 'c7traps'
  | DomainId;

interface DrillViewProps {
  questions: Question[];
  progress: UserProgress;
  weakestDomains: DomainId[];
  filter: DrillFilter;
  onFilterChange: (filter: DrillFilter) => void;
  onAnswer: (questionId: string, isCorrect: boolean) => void;
}

function pickNextQuestion(
  pool: Question[],
  progress: UserProgress,
  excludeId?: string
): Question | null {
  if (pool.length === 0) return null;
  const candidates = pool.length > 1 && excludeId ? pool.filter((q) => q.id !== excludeId) : pool;
  const now = Date.now();

  // Prioritize: (1) due ungraduated graveyard items, (2) unseen items, (3) lowest accuracy, with randomness
  const scored = candidates.map((q) => {
    const g = progress.graveyard[q.id];
    const stat = progress.statsByQuestion[q.id];
    let priority = 0;

    if (g && !g.graduated && g.nextReviewAt <= now) {
      priority += 120;
    } else if (g && !g.graduated) {
      priority += 70;
    }

    if (!stat || stat.attempts === 0) {
      priority += 45;
    } else {
      const acc = stat.correct / stat.attempts;
      priority += Math.round((1 - acc) * 40);
    }

    // Add jitter so endless drills don't feel strictly deterministic
    priority += Math.random() * 35;
    return { q, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);
  return scored[0]?.q ?? null;
}

export function DrillView({
  questions,
  progress,
  weakestDomains,
  filter,
  onFilterChange,
  onAnswer,
}: DrillViewProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [showAllDistractors, setShowAllDistractors] = useState(true);
  const [showTrapCard, setShowTrapCard] = useState(false);

  const filteredPool = useMemo(() => {
    if (filter === 'all') return questions;
    if (filter === 'weakest') {
      const weakSet = new Set(weakestDomains);
      const list = questions.filter((q) => weakSet.has(q.domain));
      return list.length > 0 ? list : questions;
    }
    if (filter === 'graveyard') {
      return questions.filter((q) => {
        const g = progress.graveyard[q.id];
        return g && !g.graduated;
      });
    }
    if (filter === 'brutal') {
      return questions.filter((q) => q.difficulty === 'brutal');
    }
    if (filter === 'boss') {
      return questions.filter((q) => q.bossFight);
    }
    if (filter === 'c7traps') {
      return questions.filter((q) => q.c7Trap);
    }
    return questions.filter((q) => q.domain === filter);
  }, [filter, progress.graveyard, questions, weakestDomains]);

  const [currentQuestionId, setCurrentQuestionId] = useState<string | null>(() => {
    const first = pickNextQuestion(filteredPool, progress);
    return first?.id ?? null;
  });

  // Pin the answered question until the user explicitly advances/skips/changes filter,
  // so graduating from Graveyard (2/2) or shifting weakestDomains never evicts the card mid-review!
  const currentQuestion = useMemo(() => {
    if (selectedIdx !== null && currentQuestionId) {
      const pinned = questions.find((q) => q.id === currentQuestionId);
      if (pinned) return pinned;
    }
    const found = filteredPool.find((q) => q.id === currentQuestionId);
    if (found) return found;
    return filteredPool[0] ?? null;
  }, [currentQuestionId, filteredPool, questions, selectedIdx]);

  const advanceQuestion = useCallback(
    (poolOverride?: Question[]) => {
      const pool = poolOverride ?? filteredPool;
      const next = pickNextQuestion(pool, progress, currentQuestion?.id);
      setCurrentQuestionId(next?.id ?? null);
      setSelectedIdx(null);
      setShowAllDistractors(true);
      setShowTrapCard(false);
    },
    [currentQuestion?.id, filteredPool, progress]
  );

  const handleFilterChange = (nextFilter: DrillFilter) => {
    onFilterChange(nextFilter);
    setSelectedIdx(null);
    setShowTrapCard(false);
    // Compute pool immediately for instant fresh question
    const nextPool =
      nextFilter === 'all'
        ? questions
        : nextFilter === 'weakest'
          ? questions.filter((q) => weakestDomains.includes(q.domain))
          : nextFilter === 'graveyard'
            ? questions.filter((q) => progress.graveyard[q.id] && !progress.graveyard[q.id].graduated)
            : nextFilter === 'brutal'
              ? questions.filter((q) => q.difficulty === 'brutal')
              : nextFilter === 'boss'
                ? questions.filter((q) => q.bossFight)
                : nextFilter === 'c7traps'
                  ? questions.filter((q) => q.c7Trap)
                  : questions.filter((q) => q.domain === nextFilter);
    const next = pickNextQuestion(nextPool, progress);
    setCurrentQuestionId(next?.id ?? null);
  };

  const handleSelectOption = useCallback(
    (idx: number) => {
      if (!currentQuestion || selectedIdx !== null) return;
      setCurrentQuestionId(currentQuestion.id);
      setSelectedIdx(idx);
      onAnswer(currentQuestion.id, idx === currentQuestion.correctIndex);
    },
    [currentQuestion, onAnswer, selectedIdx]
  );

  // Full keyboard control: 1-4 / A-D to answer, Enter for next, Space to flip/toggle trap summary
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreShortcut(e)) return;

      const keyMap: Record<string, number> = {
        '1': 0,
        '2': 1,
        '3': 2,
        '4': 3,
        a: 0,
        b: 1,
        c: 2,
        d: 3,
      };
      const lower = e.key.toLowerCase();

      if (selectedIdx === null && lower in keyMap) {
        e.preventDefault();
        handleSelectOption(keyMap[lower]);
      } else if (e.key === 'Enter' && selectedIdx !== null) {
        e.preventDefault();
        advanceQuestion();
      } else if (e.key === ' ') {
        e.preventDefault();
        if (selectedIdx !== null) {
          setShowAllDistractors((prev) => !prev);
        } else {
          setShowTrapCard((prev) => !prev);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [advanceQuestion, handleSelectOption, selectedIdx]);

  const activeGraveyardCount = useMemo(() => {
    const validIds = new Set(questions.map((q) => q.id));
    return Object.values(progress.graveyard).filter(
      (g) => !g.graduated && validIds.has(g.questionId)
    ).length;
  }, [progress.graveyard, questions]);

  const graveyardEntry = currentQuestion ? progress.graveyard[currentQuestion.id] : undefined;
  const domainMeta = currentQuestion ? DOMAIN_MAP[currentQuestion.domain] : null;
  const answered = selectedIdx !== null;
  const isCorrect = currentQuestion && selectedIdx === currentQuestion.correctIndex;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header + Live Streak */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Endless Drill Mode
          </h1>
          <p className="text-xs text-[#B2C9CC] mt-0.5 font-mono">
            <kbd>1</kbd>–<kbd>4</kbd> or <kbd>A</kbd>–<kbd>D</kbd> answer ·{' '}
            <kbd>Space</kbd> flip hint / distractors · <kbd>Enter</kbd> next
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#7BC0C9]/20 bg-[#253B3E] px-3 py-1.5 text-xs font-mono">
            <Flame
              className={`w-3.5 h-3.5 ${
                progress.streak.sessionCorrectStreak > 0 ? 'text-amber-400' : 'text-[#8EA6A9]'
              }`}
              aria-hidden="true"
            />
            <span className="text-[#B2C9CC]">streak</span>
            <span className="text-zinc-100 font-semibold">
              {progress.streak.sessionCorrectStreak}
            </span>
          </div>

          <button
            type="button"
            onClick={() => advanceQuestion()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#7BC0C9]/20 bg-[#253B3E] hover:bg-white/5 px-3 py-1.5 text-xs font-mono text-zinc-300 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            Skip
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Drill domain filters">
        {[
          { id: 'all' as DrillFilter, label: `All (${questions.length})` },
          { id: 'weakest' as DrillFilter, label: 'Weakest Areas Only' },
          {
            id: 'graveyard' as DrillFilter,
            label: `Graveyard (${activeGraveyardCount})`,
          },
          {
            id: 'brutal' as DrillFilter,
            label: `Brutal Only (${questions.filter((q) => q.difficulty === 'brutal').length})`,
          },
          {
            id: 'boss' as DrillFilter,
            label: `Boss Fights (${questions.filter((q) => q.bossFight).length})`,
          },
          { id: 'c7traps' as DrillFilter, label: 'C7 → C8 Traps' },
          ...DOMAINS.map((d) => ({
            id: d.id as DrillFilter,
            label: `${d.shortName} (${questions.filter((q) => q.domain === d.id).length})`,
          })),
        ].map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={(e) => {
                handleFilterChange(chip.id);
                if (e.detail > 0) e.currentTarget.blur();
              }}
              aria-pressed={active}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                active
                  ? 'border-[#67EBFC]/45 bg-[#67EBFC]/15 text-[#9FF3FE]'
                  : 'border-[#7BC0C9]/20 bg-[#253B3E] text-[#B2C9CC] hover:text-zinc-200 hover:border-white/20'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Empty state (e.g. empty Graveyard filter) */}
      {!currentQuestion ? (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-8 text-center space-y-3">
          <Sparkles className="w-7 h-7 text-emerald-400 mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-zinc-100">
            {filter === 'graveyard'
              ? 'Your Mistake Graveyard is empty.'
              : 'No questions match this filter.'}
          </h2>
          <p className="text-sm text-[#B2C9CC] max-w-md mx-auto">
            {filter === 'graveyard'
              ? 'Either you have not missed anything yet, or you graduated every single mistake twice in a row. Respect.'
              : 'Switch back to All Domains to keep drilling.'}
          </p>
          <button
            type="button"
            onClick={() => handleFilterChange('all')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#67EBFC] text-[#142325] font-semibold text-xs hover:bg-[#8BF2FF] cursor-pointer"
          >
            Drill All Domains
          </button>
        </div>
      ) : (
        <article className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Question metadata strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded border"
                style={{
                  color: domainMeta?.accent,
                  borderColor: `${domainMeta?.accent}44`,
                  backgroundColor: `${domainMeta?.accent}15`,
                }}
              >
                {domainMeta?.shortName}
              </span>
              <span className="font-mono text-[11px] text-[#B2C9CC]">
                {currentQuestion.topic}
              </span>
              <span
                className={`font-mono text-[10px] uppercase px-1.5 py-0.5 rounded border ${
                  currentQuestion.difficulty === 'brutal'
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                }`}
              >
                {currentQuestion.difficulty}
              </span>
              {currentQuestion.bossFight && (
                <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border border-rose-400/50 bg-rose-500/20 text-rose-200">
                  BOSS FIGHT
                </span>
              )}
              {currentQuestion.c7Trap && (
                <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded border border-violet-500/35 bg-violet-500/10 text-violet-300">
                  C7→C8 trap
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 font-mono text-[11px] text-[#8EA6A9]">
              {graveyardEntry && !graveyardEntry.graduated && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-300">
                  <Skull className="w-3 h-3" aria-hidden="true" />
                  Graveyard ({graveyardEntry.consecutiveCorrect}/2 to clear)
                </span>
              )}
              <span>#{currentQuestion.id}</span>
            </div>
          </div>

          {/* Prompt */}
          <div className="space-y-4">
            <p className="text-[15px] sm:text-base text-zinc-100 leading-relaxed font-normal">
              {currentQuestion.prompt}
            </p>
            {currentQuestion.codeSnippet && (
              <CodeBlock snippet={currentQuestion.codeSnippet} />
            )}
          </div>

          {/* Pre-answer Spacebar Peek Hint */}
          {!answered && showTrapCard && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.08] p-3 text-xs text-amber-100">
              <span className="font-mono font-semibold text-amber-300 uppercase">
                Trap Radar (Space to hide):{' '}
              </span>
              {currentQuestion.trapSummary.trap}
            </div>
          )}

          {/* Options */}
          <div className="space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const isChosen = selectedIdx === idx;
              const isOptionCorrect = idx === currentQuestion.correctIndex;

              let borderCls =
                'border-[#7BC0C9]/20 bg-[#2D474A] hover:border-white/25 hover:bg-[#365458]';
              if (answered && isOptionCorrect) {
                borderCls = 'border-emerald-500/55 bg-emerald-500/[0.11]';
              } else if (answered && isChosen && !isOptionCorrect) {
                borderCls = 'border-rose-500/55 bg-rose-500/[0.11]';
              } else if (answered) {
                borderCls = 'border-[#7BC0C9]/15 bg-[#253B3E] opacity-90';
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full text-left rounded-xl border p-4 transition-all cursor-pointer disabled:cursor-default ${borderCls}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
                      <kbd>{idx + 1}</kbd>
                      <span className="font-mono text-xs font-bold text-[#B2C9CC]">
                        {opt.label}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm text-zinc-100 leading-snug">
                          {opt.text}
                        </span>
                        {answered && isOptionCorrect && (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        {answered && isChosen && !isOptionCorrect && (
                          <XCircle
                            className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      {/* Autopsy rationale for right answer AND all 3 distractors */}
                      {answered && (showAllDistractors || isOptionCorrect || isChosen) && (
                        <div
                          className={`text-xs leading-relaxed pt-2 border-t ${
                            isOptionCorrect
                              ? 'border-emerald-500/25 text-emerald-200/95'
                              : isChosen
                                ? 'border-rose-500/25 text-rose-200/95'
                                : 'border-[#7BC0C9]/15 text-[#B2C9CC]'
                          }`}
                        >
                          <span className="font-mono font-semibold uppercase text-[10px] mr-1.5">
                            {isOptionCorrect ? 'Why Zeebe does this:' : 'Distractor autopsy:'}
                          </span>
                          {opt.rationale}
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Post-answer Banner + Trap vs Reality Summary (live region always mounted) */}
          <div aria-live="polite">
            {answered && (
              <div className="space-y-3 pt-2 border-t border-[#7BC0C9]/20">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/[0.06] p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-rose-300 font-semibold mb-1">
                      <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                      The Trap
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {currentQuestion.trapSummary.trap}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-300 font-semibold mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      The Zeebe Reality
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed">
                      {currentQuestion.trapSummary.reality}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs font-mono">
                    <span
                      className={
                        isCorrect ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                      }
                    >
                      {isCorrect
                        ? graveyardEntry?.graduated
                          ? 'Graduated from Graveyard (2/2 streak)!'
                          : 'Correct.'
                        : 'Buried in Mistake Graveyard (needs 2x streak to clear).'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllDistractors((p) => !p)}
                      className="inline-flex items-center gap-1 text-[#B2C9CC] hover:text-zinc-200 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      {showAllDistractors ? 'Compact' : 'Show all 3 distractors'} <kbd>Space</kbd>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => advanceQuestion()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#67EBFC] text-[#142325] font-semibold text-xs hover:bg-[#8BF2FF] transition-colors cursor-pointer"
                  >
                    Next Question
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    <kbd>Enter</kbd>
                  </button>
                </div>
              </div>
            )}
          </div>
        </article>
      )}
    </div>
  );
}
