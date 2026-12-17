import {
  AlertOctagon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  RotateCcw,
  Skull,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DOMAIN_MAP,
  type GraveyardEntry,
  type Question,
  type UserProgress,
} from '../types';
import { CodeBlock } from './CodeBlock';

interface GraveyardViewProps {
  questions: Question[];
  progress: UserProgress;
  onStartGraveyardDrill: () => void;
  onReburyQuestion: (questionId: string) => void;
}

export function GraveyardView({
  questions,
  progress,
  onStartGraveyardDrill,
  onReburyQuestion,
}: GraveyardViewProps) {
  const [showGraduated, setShowGraduated] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const questionsById = useMemo(
    () => new Map(questions.map((q) => [q.id, q])),
    [questions]
  );

  const entries = useMemo(() => {
    const all: { entry: GraveyardEntry; question: Question }[] = [];
    for (const entry of Object.values(progress.graveyard)) {
      const q = questionsById.get(entry.questionId);
      if (q) all.push({ entry, question: q });
    }
    all.sort((a, b) => b.entry.lastMissedAt - a.entry.lastMissedAt);
    return all;
  }, [progress.graveyard, questionsById]);

  const activeEntries = entries.filter((e) => !e.entry.graduated);
  const graduatedEntries = entries.filter((e) => e.entry.graduated);
  const visibleEntries = showGraduated ? graduatedEntries : activeEntries;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 flex items-center gap-2">
            <Skull className="w-5 h-5 text-rose-400" aria-hidden="true" />
            Mistake Graveyard
          </h1>
          <p className="text-sm text-[#B2C9CC] mt-0.5">
            Every wrong answer lands here. Get a question right{' '}
            <strong className="text-zinc-200">twice in a row</strong> via spaced repetition to resurrect it.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeEntries.length > 0 && (
            <button
              type="button"
              onClick={onStartGraveyardDrill}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 text-white font-semibold text-xs hover:bg-rose-400 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Drill Graveyard ({activeEntries.length})
            </button>
          )}
        </div>
      </div>

      {/* Active vs Graduated Tabs */}
      <div className="inline-flex rounded-lg border border-[#7BC0C9]/20 bg-[#253B3E] p-1 gap-1 text-xs font-mono">
        <button
          type="button"
          aria-pressed={!showGraduated}
          onClick={() => {
            setNowMs(Date.now());
            setShowGraduated(false);
          }}
          className={`px-3 py-1.5 rounded-md cursor-pointer ${
            !showGraduated
              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
              : 'text-[#B2C9CC] hover:text-zinc-200 border border-transparent'
          }`}
        >
          Haunting You ({activeEntries.length})
        </button>
        <button
          type="button"
          aria-pressed={showGraduated}
          onClick={() => {
            setNowMs(Date.now());
            setShowGraduated(true);
          }}
          className={`px-3 py-1.5 rounded-md cursor-pointer ${
            showGraduated
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'text-[#B2C9CC] hover:text-zinc-200 border border-transparent'
          }`}
        >
          Graduated ({graduatedEntries.length})
        </button>
      </div>

      {visibleEntries.length === 0 ? (
        <div className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-8 text-center space-y-2.5">
          <Sparkles className="w-6 h-6 text-emerald-400 mx-auto" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-zinc-100">
            {showGraduated
              ? 'No graduated mistakes yet.'
              : 'Zero active ghosts in the Graveyard.'}
          </h2>
          <p className="text-xs text-[#B2C9CC] max-w-md mx-auto">
            {showGraduated
              ? 'Drill your active mistakes and nail them twice in a row to move them here.'
              : 'Hit Drill Mode or a 60-Q Mock Exam. Anything Zeebe trips you up on will appear here with a Trap vs. Reality breakdown.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleEntries.map(({ entry, question }) => {
            const meta = DOMAIN_MAP[question.domain];
            const isExpanded = expandedId === question.id;
            const isDue = !entry.graduated && entry.nextReviewAt <= nowMs;

            return (
              <article
                key={question.id}
                className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span
                      className="px-2 py-0.5 rounded border text-[11px]"
                      style={{
                        color: meta.accent,
                        borderColor: `${meta.accent}44`,
                        backgroundColor: `${meta.accent}15`,
                      }}
                    >
                      {meta.shortName}
                    </span>
                    <span className="text-zinc-300 font-semibold">{question.topic}</span>
                    <span className="text-[#8EA6A9]">· missed {entry.missCount}x</span>
                    {isDue && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px]">
                        DUE NOW
                      </span>
                    )}
                  </div>

                  {/* 2x Streak Pips */}
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex items-center gap-1"
                      aria-label={`Streak ${entry.consecutiveCorrect} of 2`}
                    >
                      {[0, 1].map((pip) => (
                        <span
                          key={pip}
                          className={`w-2.5 h-2.5 rounded-full border ${
                            entry.consecutiveCorrect > pip
                              ? 'bg-emerald-400 border-emerald-400'
                              : 'bg-transparent border-zinc-600'
                          }`}
                        />
                      ))}
                      <span className="ml-1 font-mono text-[11px] text-[#B2C9CC]">
                        {entry.consecutiveCorrect}/2
                      </span>
                    </div>

                    {entry.graduated && (
                      <button
                        type="button"
                        onClick={() => {
                          setNowMs(Date.now());
                          onReburyQuestion(question.id);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-[#B2C9CC] hover:text-rose-300 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        Re-queue
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : question.id)
                      }
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1 text-xs font-mono text-[#B2C9CC] hover:text-zinc-100 cursor-pointer"
                    >
                      {isExpanded ? 'Hide Q' : 'Full Q'}
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* The Trap vs The Zeebe Reality */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/[0.06] p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-rose-300 font-semibold mb-1">
                      <AlertOctagon className="w-3 h-3" aria-hidden="true" />
                      The Trap
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {question.trapSummary.trap}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-semibold mb-1">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      The Zeebe Reality
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed">
                      {question.trapSummary.reality}
                    </p>
                  </div>
                </div>

                {/* Expandable Full Question & Correct Answer */}
                {isExpanded && (
                  <div className="pt-3 border-t border-[#7BC0C9]/20 space-y-3">
                    <p className="text-sm text-zinc-200 leading-relaxed">
                      {question.prompt}
                    </p>
                    {question.codeSnippet && (
                      <CodeBlock snippet={question.codeSnippet} compact />
                    )}
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-1">
                      <div className="font-mono font-semibold text-emerald-300">
                        Correct Answer ({question.options[question.correctIndex].label}):
                      </div>
                      <div className="text-zinc-100">
                        {question.options[question.correctIndex].text}
                      </div>
                      <p className="text-zinc-300 pt-1">
                        {question.options[question.correctIndex].rationale}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
