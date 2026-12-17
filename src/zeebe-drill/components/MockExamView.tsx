import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Play,
  RotateCcw,
  Skull,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { shouldIgnoreShortcut } from '../lib/keyboard';
import { buildWeightedMockExam } from '../lib/storage';
import {
  DOMAINS,
  DOMAIN_MAP,
  type ActiveMockSession,
  type DomainScoreSummary,
  type MockExamResult,
  type Question,
  type UserProgress,
} from '../types';
import { CodeBlock } from './CodeBlock';

interface MockExamViewProps {
  questions: Question[];
  progress: UserProgress;
  onUpdateActiveMock: (session: ActiveMockSession | null) => void;
  onCompleteMock: (result: MockExamResult) => void;
}

const EXAM_DURATION_SECONDS = 75 * 60; // 75 minutes
const PASSING_PERCENT = 65;

function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MockExamView({
  questions,
  progress,
  onUpdateActiveMock,
  onCompleteMock,
}: MockExamViewProps) {
  const questionsById = useMemo(
    () => new Map(questions.map((q) => [q.id, q])),
    [questions]
  );

  const [reviewResult, setReviewResult] = useState<MockExamResult | null>(null);
  const [reviewFilterMissedOnly, setReviewFilterMissedOnly] = useState(true);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const confirmDialogRef = useRef<HTMLDialogElement | null>(null);
  const submittedSessionIdRef = useRef<string | null>(null);

  const session = progress.activeMock;
  const sessionRef = useRef<ActiveMockSession | null>(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const remainingSeconds = session
    ? Math.max(
        0,
        session.durationSeconds - Math.floor((nowTick - session.startedAt) / 1000)
      )
    : EXAM_DURATION_SECONDS;

  const submitExam = useCallback(
    (activeSession: ActiveMockSession) => {
      // Idempotency guard against concurrent timer expiry + manual dialog submit
      if (submittedSessionIdRef.current === activeSession.id) return;
      submittedSessionIdRef.current = activeSession.id;

      if (confirmDialogRef.current?.open) {
        confirmDialogRef.current.close();
      }

      const completedAt = Date.now();
      const timeUsedSeconds = Math.min(
        activeSession.durationSeconds,
        Math.max(1, Math.floor((completedAt - activeSession.startedAt) / 1000))
      );

      let score = 0;
      let resolvedTotal = 0;
      const resolvedIds: string[] = [];
      const missedQuestionIds: string[] = [];
      const domainBuckets: Record<string, { correct: number; total: number }> = {};

      for (const d of DOMAINS) {
        domainBuckets[d.id] = { correct: 0, total: 0 };
      }

      for (const qId of activeSession.questionIds) {
        const q = questionsById.get(qId);
        if (!q) continue;
        resolvedTotal += 1;
        resolvedIds.push(qId);
        domainBuckets[q.domain].total += 1;
        const chosen = activeSession.answers[qId];
        if (chosen === q.correctIndex) {
          score += 1;
          domainBuckets[q.domain].correct += 1;
        } else {
          missedQuestionIds.push(qId);
        }
      }

      const percent = resolvedTotal > 0 ? Math.round((score / resolvedTotal) * 100) : 0;
      const domainScores: DomainScoreSummary[] = DOMAINS.map((d) => {
        const b = domainBuckets[d.id];
        return {
          domain: d.id,
          correct: b.correct,
          total: b.total,
          percent: b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0,
        };
      });

      const result: MockExamResult = {
        id: activeSession.id,
        completedAt,
        score,
        total: resolvedTotal,
        percent,
        passed: percent >= PASSING_PERCENT,
        timeUsedSeconds,
        domainScores,
        questionIds: resolvedIds,
        answers: activeSession.answers,
        missedQuestionIds,
      };

      onCompleteMock(result);
      setReviewResult(result);
      setReviewFilterMissedOnly(true);
    },
    [onCompleteMock, questionsById]
  );

  // Stable countdown interval keyed only on session?.id (prevents timer freezing on rapid clicks)
  const activeSessionId = session?.id ?? null;
  useEffect(() => {
    if (!activeSessionId) return;

    const checkTick = () => {
      const current = sessionRef.current;
      if (!current) return;
      const now = Date.now();
      setNowTick(now);
      const elapsed = Math.floor((now - current.startedAt) / 1000);
      if (elapsed >= current.durationSeconds) {
        submitExam(current);
      }
    };

    // Immediate check on mount/resume for already-expired sessions
    checkTick();
    const id = window.setInterval(checkTick, 1000);
    return () => window.clearInterval(id);
  }, [activeSessionId, submitExam]);

  const startNewExam = () => {
    const selected = buildWeightedMockExam(questions);
    const newSession: ActiveMockSession = {
      id: `mock-${Date.now()}`,
      startedAt: Date.now(),
      durationSeconds: EXAM_DURATION_SECONDS,
      questionIds: selected.map((q) => q.id),
      answers: {},
      flaggedIds: [],
      currentIndex: 0,
    };
    setReviewResult(null);
    setNowTick(Date.now());
    onUpdateActiveMock(newSession);
  };

  const currentQuestion = session
    ? questionsById.get(session.questionIds[session.currentIndex])
    : null;

  const setAnswer = useCallback(
    (optionIndex: number) => {
      if (!session || !currentQuestion) return;
      onUpdateActiveMock({
        ...session,
        answers: { ...session.answers, [currentQuestion.id]: optionIndex },
      });
    },
    [currentQuestion, onUpdateActiveMock, session]
  );

  const toggleFlag = useCallback(() => {
    if (!session || !currentQuestion) return;
    const exists = session.flaggedIds.includes(currentQuestion.id);
    onUpdateActiveMock({
      ...session,
      flaggedIds: exists
        ? session.flaggedIds.filter((id) => id !== currentQuestion.id)
        : [...session.flaggedIds, currentQuestion.id],
    });
  }, [currentQuestion, onUpdateActiveMock, session]);

  const goIndex = useCallback(
    (idx: number) => {
      if (!session) return;
      const clamped = Math.max(0, Math.min(session.questionIds.length - 1, idx));
      onUpdateActiveMock({ ...session, currentIndex: clamped });
    },
    [onUpdateActiveMock, session]
  );

  // Keyboard shortcuts during active exam
  useEffect(() => {
    if (!session || !currentQuestion) return;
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
      if (lower in keyMap) {
        e.preventDefault();
        setAnswer(keyMap[lower]);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (session.currentIndex >= session.questionIds.length - 1) {
          confirmDialogRef.current?.showModal();
        } else {
          goIndex(session.currentIndex + 1);
        }
      } else if (e.key === 'ArrowRight' || lower === 'j') {
        e.preventDefault();
        goIndex(session.currentIndex + 1);
      } else if (e.key === 'ArrowLeft' || lower === 'k') {
        e.preventDefault();
        goIndex(session.currentIndex - 1);
      } else if (lower === 'f') {
        e.preventDefault();
        toggleFlag();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQuestion, goIndex, session, setAnswer, toggleFlag]);

  // 1) POST-EXAM BREAKDOWN VIEW
  if (reviewResult) {
    const shownIds = reviewFilterMissedOnly
      ? reviewResult.missedQuestionIds
      : reviewResult.questionIds;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
              Mock Exam Autopsy
            </h1>
            <p className="text-xs text-[#B2C9CC] font-mono mt-0.5">
              Completed in {formatTimer(reviewResult.timeUsedSeconds)} · Every missed question was buried in your Graveyard.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReviewResult(null)}
              className="px-3 py-2 rounded-lg border border-[#7BC0C9]/20 bg-[#253B3E] text-xs font-mono text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              Back to Mock Lobby
            </button>
            <button
              type="button"
              onClick={startNewExam}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#67EBFC] text-[#142325] font-semibold text-xs hover:bg-[#8BF2FF] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              New 60-Q Mock
            </button>
          </div>
        </div>

        {/* Pass/Fail Banner */}
        <div
          className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
            reviewResult.passed
              ? 'border-emerald-500/40 bg-emerald-500/[0.08]'
              : 'border-rose-500/40 bg-rose-500/[0.08]'
          }`}
        >
          <div className="flex items-center gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                reviewResult.passed
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              {reviewResult.passed ? (
                <Award className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Skull className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <span
                  className={`font-mono text-xs font-bold uppercase px-2 py-0.5 rounded ${
                    reviewResult.passed
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {reviewResult.passed ? 'PASS' : 'FAIL'}
                </span>
                <span className="text-2xl font-mono font-bold text-zinc-100">
                  {reviewResult.percent}%
                </span>
                <span className="text-sm font-mono text-[#B2C9CC]">
                  ({reviewResult.score} / {reviewResult.total})
                </span>
              </div>
              <p className="text-xs text-zinc-300 mt-1">
                {reviewResult.passed
                  ? 'Cleared the 65% Camunda 8.8 threshold. Still inspect every miss below before booking.'
                  : 'Below the 65% passing bar (39/60). Review the domain carnage below and drill your Graveyard.'}
              </p>
            </div>
          </div>

          <div className="text-right font-mono text-xs text-[#B2C9CC]">
            <div>Pass threshold: 65% (39/60)</div>
            <div>Missed: {reviewResult.missedQuestionIds.length}</div>
          </div>
        </div>

        {/* Per-domain breakdown */}
        <div className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-100">Score by Blueprint Domain</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {reviewResult.domainScores.map((ds) => {
              const meta = DOMAIN_MAP[ds.domain];
              if (!meta) return null;
              const domainPass = ds.percent >= PASSING_PERCENT;
              return (
                <div
                  key={ds.domain}
                  className="rounded-lg border border-[#7BC0C9]/20 bg-[#1B2D2F] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-zinc-200 truncate">
                      {meta.shortName}
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        domainPass ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {ds.percent}% ({ds.correct}/{ds.total})
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${ds.percent}%`,
                        backgroundColor: domainPass ? '#10b981' : '#f43f5e',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Missed Questions Review */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-100">
              Question Review ({shownIds.length})
            </h2>
            <div className="inline-flex rounded-lg border border-[#7BC0C9]/20 bg-[#253B3E] p-0.5 text-xs font-mono">
              <button
                type="button"
                aria-pressed={reviewFilterMissedOnly}
                onClick={() => setReviewFilterMissedOnly(true)}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  reviewFilterMissedOnly
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'text-[#B2C9CC] hover:text-zinc-200'
                }`}
              >
                Missed Only ({reviewResult.missedQuestionIds.length})
              </button>
              <button
                type="button"
                aria-pressed={!reviewFilterMissedOnly}
                onClick={() => setReviewFilterMissedOnly(false)}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  !reviewFilterMissedOnly
                    ? 'bg-cyan-500/20 text-[#67EBFC]'
                    : 'text-[#B2C9CC] hover:text-zinc-200'
                }`}
              >
                All Questions ({reviewResult.questionIds.length})
              </button>
            </div>
          </div>

          {shownIds.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center text-sm text-emerald-200">
              Zero missed questions. 100% perfection. Go take the real exam already.
            </div>
          ) : (
            <div className="space-y-4">
              {shownIds.map((qId, idx) => {
                const q = questionsById.get(qId);
                if (!q) return null;
                const chosen = reviewResult.answers[qId];
                const meta = DOMAIN_MAP[q.domain];

                return (
                  <article
                    key={qId}
                    className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <div className="flex items-center gap-2">
                        <span className="text-[#8EA6A9]">#{idx + 1}</span>
                        <span style={{ color: meta.accent }}>{meta.shortName}</span>
                        <span className="text-[#8EA6A9]">· {q.topic}</span>
                      </div>
                      {chosen === q.correctIndex ? (
                        <span className="text-emerald-400">CORRECT</span>
                      ) : chosen === undefined ? (
                        <span className="text-amber-400">UNANSWERED</span>
                      ) : (
                        <span className="text-rose-400">
                          PICKED {q.options[chosen].label} (CORRECT: {q.options[q.correctIndex].label})
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-zinc-100 leading-relaxed">{q.prompt}</p>
                    {q.codeSnippet && <CodeBlock snippet={q.codeSnippet} compact />}

                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isRight = optIdx === q.correctIndex;
                        const isPicked = optIdx === chosen;
                        return (
                          <div
                            key={opt.label}
                            className={`rounded-lg border p-3 text-xs ${
                              isRight
                                ? 'border-emerald-500/40 bg-emerald-500/10'
                                : isPicked
                                  ? 'border-rose-500/40 bg-rose-500/10'
                                  : 'border-[#7BC0C9]/15 bg-[#1B2D2F]'
                            }`}
                          >
                            <div className="flex items-start gap-2 font-medium text-zinc-100">
                              <span className="font-mono text-[#B2C9CC]">{opt.label}.</span>
                              <span>{opt.text}</span>
                            </div>
                            <p className="mt-1.5 pl-5 text-[#B2C9CC] leading-relaxed">
                              {opt.rationale}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2) MOCK LOBBY (NO ACTIVE SESSION)
  if (!session) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                Real Pressure Mode
              </span>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
                Camunda 8.8 Certified Professional – Developer Mock Exam
              </h1>
              <p className="text-sm text-[#B2C9CC] max-w-2xl">
                60 scenario-based single-choice questions weighted to the 8.8 blueprint. 75-minute hard countdown. No feedback until submission. Every missed question auto-ships to your Mistake Graveyard.
              </p>
            </div>
            <button
              type="button"
              onClick={startNewExam}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#67EBFC] text-[#142325] font-semibold text-sm hover:bg-[#8BF2FF] transition-colors cursor-pointer shrink-0"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Start 60-Question Mock
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {DOMAINS.map((d) => (
              <div
                key={d.id}
                className="rounded-lg border border-[#7BC0C9]/20 bg-[#1B2D2F] p-3 space-y-1"
              >
                <div className="text-[11px] font-mono text-[#B2C9CC] truncate">
                  {d.shortName}
                </div>
                <div className="flex items-baseline justify-between">
                  <span
                    className="text-lg font-mono font-bold"
                    style={{ color: d.accent }}
                  >
                    {d.mockCount}Q
                  </span>
                  <span className="text-[11px] font-mono text-[#8EA6A9]">
                    {d.weight}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-mono text-[#B2C9CC] border-t border-[#7BC0C9]/20 pt-4">
            <span>Passing threshold: <strong className="text-zinc-200">65% (39/60)</strong></span>
            <span>Time limit: <strong className="text-zinc-200">75:00</strong></span>
            <span>Shortcuts: <kbd>1</kbd>–<kbd>4</kbd> pick · <kbd>F</kbd> flag · <kbd>←</kbd>/<kbd>→</kbd> nav</span>
          </div>
        </div>

        {/* Past Mock Attempts */}
        {progress.mockHistory.length > 0 && (
          <div className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-zinc-100">
              Previous Mock Runs ({progress.mockHistory.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <caption className="visually-hidden">Past mock exam attempts</caption>
                <thead>
                  <tr className="border-b border-[#7BC0C9]/20 text-[#B2C9CC]">
                    <th scope="col" className="py-2 pr-4 font-medium">Date</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Result</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Score</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Time Used</th>
                    <th scope="col" className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {progress.mockHistory.map((m) => (
                    <tr key={m.id} className="text-zinc-200">
                      <td className="py-2.5 pr-4 text-[#B2C9CC]">
                        {new Date(m.completedAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            m.passed
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {m.passed ? 'PASS' : 'FAIL'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">
                        {m.percent}% ({m.score}/{m.total})
                      </td>
                      <td className="py-2.5 pr-4 text-[#B2C9CC]">
                        {formatTimer(m.timeUsedSeconds)}
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => setReviewResult(m)}
                          className="text-[#67EBFC] hover:underline cursor-pointer"
                        >
                          Inspect breakdown
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 3) ACTIVE EXAM IN PROGRESS
  const answeredCount = Object.keys(session.answers).length;
  const totalCount = session.questionIds.length;
  const unansweredCount = totalCount - answeredCount;
  const isFlagged = currentQuestion
    ? session.flaggedIds.includes(currentQuestion.id)
    : false;
  const chosenIndex = currentQuestion ? session.answers[currentQuestion.id] : undefined;
  const lowTime = remainingSeconds < 10 * 60;

  return (
    <div className="space-y-4">
      {/* Top Exam HUD (positioned with 8px gap below the sticky h-16 global header) */}
      <div className="sticky top-[4.5rem] z-20 surface-card rounded-2xl backdrop-blur-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-mono font-semibold text-zinc-100">
            MOCK EXAM · Q{session.currentIndex + 1}/{totalCount}
          </h1>
          <span className="text-xs font-mono text-[#B2C9CC]">
            Answered: <strong className="text-zinc-200">{answeredCount}</strong>/{totalCount}
          </span>
          {session.flaggedIds.length > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-300">
              <Flag className="w-3 h-3" aria-hidden="true" />
              {session.flaggedIds.length} flagged
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-sm font-bold ${
              lowTime
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                : 'border-[#7BC0C9]/20 bg-[#162628] text-[#67EBFC]'
            }`}
            aria-label={`Time remaining ${formatTimer(remainingSeconds)}`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            {formatTimer(remainingSeconds)}
          </div>

          <button
            type="button"
            onClick={() => confirmDialogRef.current?.showModal()}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 font-semibold text-xs hover:bg-emerald-400 cursor-pointer"
          >
            Submit Exam
          </button>
        </div>
      </div>

      {/* Main Split: Question Card + 60-Q Navigator */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-4 items-start">
        {currentQuestion && (
          <article className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <span className="text-[#B2C9CC]">
                Question {session.currentIndex + 1} of {totalCount}
              </span>
              <button
                type="button"
                onClick={toggleFlag}
                aria-pressed={isFlagged}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer ${
                  isFlagged
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                    : 'border-[#7BC0C9]/20 text-[#B2C9CC] hover:text-zinc-200'
                }`}
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                {isFlagged ? 'Flagged' : 'Flag'} <kbd>F</kbd>
              </button>
            </div>

            <p className="text-[15px] sm:text-base text-zinc-100 leading-relaxed">
              {currentQuestion.prompt}
            </p>
            {currentQuestion.codeSnippet && (
              <CodeBlock snippet={currentQuestion.codeSnippet} />
            )}

            <div className="space-y-2.5" role="group" aria-label="Answer choices">
              {currentQuestion.options.map((opt, idx) => {
                const selected = chosenIndex === idx;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setAnswer(idx)}
                    className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#67EBFC]/70 bg-[#67EBFC]/15 text-zinc-50'
                        : 'border-[#7BC0C9]/20 bg-[#2D474A] hover:border-white/25 text-zinc-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
                        <kbd>{idx + 1}</kbd>
                        <span className="font-mono text-xs font-bold text-[#B2C9CC]">
                          {opt.label}
                        </span>
                      </div>
                      <span className="text-sm leading-snug">{opt.text}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#7BC0C9]/20">
              <button
                type="button"
                disabled={session.currentIndex === 0}
                onClick={() => goIndex(session.currentIndex - 1)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#7BC0C9]/20 text-xs font-mono text-zinc-300 hover:bg-white/5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                Prev <kbd>←</kbd>
              </button>
              <button
                type="button"
                onClick={() =>
                  session.currentIndex === totalCount - 1
                    ? confirmDialogRef.current?.showModal()
                    : goIndex(session.currentIndex + 1)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#67EBFC] text-[#142325] font-semibold text-xs hover:bg-[#8BF2FF] cursor-pointer"
              >
                {session.currentIndex === totalCount - 1 ? 'Finish & Submit' : 'Next'}
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                <kbd>Enter</kbd>
              </button>
            </div>
          </article>
        )}

        {/* Question Grid Navigator */}
        <aside className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-3.5 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#B2C9CC]">
            <span>Navigator</span>
            <span>{answeredCount}/{totalCount}</span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {session.questionIds.map((qId, idx) => {
              const isCurrent = idx === session.currentIndex;
              const isAnswered = session.answers[qId] !== undefined;
              const flagged = session.flaggedIds.includes(qId);

              let cls = 'border-[#7BC0C9]/20 bg-[#162628] text-[#B2C9CC] hover:border-white/25';
              if (isCurrent) {
                cls = 'border-cyan-400 bg-cyan-500/20 text-[#9FF3FE] ring-1 ring-cyan-400/50';
              } else if (flagged) {
                cls = 'border-amber-500/50 bg-amber-500/15 text-amber-200';
              } else if (isAnswered) {
                cls = 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300';
              }

              return (
                <button
                  key={qId}
                  type="button"
                  onClick={() => goIndex(idx)}
                  aria-label={`Jump to question ${idx + 1}${isAnswered ? ', answered' : ''}${flagged ? ', flagged' : ''}`}
                  className={`h-7 rounded border font-mono text-[11px] font-medium transition-colors cursor-pointer ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Abandon this mock exam without scoring?')) {
                onUpdateActiveMock(null);
              }
            }}
            className="w-full text-center text-[11px] font-mono text-[#8EA6A9] hover:text-rose-400 pt-1 cursor-pointer"
          >
            Abandon attempt
          </button>
        </aside>
      </div>

      {/* Native <dialog> Submit Confirmation */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="submit-exam-title"
        onClose={() => {
          if (confirmDialogRef.current) {
            const val = confirmDialogRef.current.returnValue;
            confirmDialogRef.current.returnValue = '';
            if (val === 'submit' && session) {
              submitExam(session);
            }
          }
        }}
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            {unansweredCount > 0 ? (
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <h2 id="submit-exam-title" className="text-base font-semibold text-zinc-100">
                Submit Mock Exam for Grading?
              </h2>
              <p className="text-sm text-[#B2C9CC] mt-1">
                {unansweredCount > 0
                  ? `You still have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'} (counted as wrong).`
                  : `All ${totalCount} questions answered with ${formatTimer(remainingSeconds)} remaining.`}
              </p>
            </div>
          </div>
          <form method="dialog" className="flex items-center justify-end gap-2 pt-2">
            <button
              value="cancel"
              autoFocus
              className="px-3.5 py-2 rounded-lg border border-[#7BC0C9]/30 bg-white/5 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
            >
              Keep Reviewing
            </button>
            <button
              value="submit"
              className="px-4 py-2 rounded-lg bg-emerald-500 text-zinc-950 font-semibold text-xs hover:bg-emerald-400 cursor-pointer"
            >
              Grade Now
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
}
