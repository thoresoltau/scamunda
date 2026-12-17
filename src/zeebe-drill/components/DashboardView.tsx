import {
  ArrowRight,
  Download,
  Flame,
  RotateCcw,
  Skull,
  Target,
  Timer,
  Upload,
  Workflow,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { BPMN_TRAP_CHALLENGES } from '../data/challenges/bpmnTraps';
import { FEEL_CHALLENGES } from '../data/challenges/feelChallenges';
import {
  sanitizeProgress,
  type DomainReadiness,
  type ExamReadinessSummary,
} from '../lib/storage';
import {
  DOMAINS,
  DOMAIN_MAP,
  type AppView,
  type DomainId,
  type UserProgress,
} from '../types';
import type { DrillFilter } from './DrillView';

interface DashboardViewProps {
  totalQuestions: number;
  activeGraveyardCount: number;
  progress: UserProgress;
  domainStats: DomainReadiness[];
  readiness: ExamReadinessSummary;
  onNavigate: (view: AppView) => void;
  onLaunchDrill: (filter: DrillFilter) => void;
  onImportProgress: (imported: UserProgress) => void;
  onResetProgress: () => void;
}

export function DashboardView({
  totalQuestions,
  activeGraveyardCount,
  progress,
  domainStats,
  readiness,
  onNavigate,
  onLaunchDrill,
  onImportProgress,
  onResetProgress,
}: DashboardViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [ioNotice, setIoNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  const totalSeen = domainStats.reduce((s, d) => s + d.seenQuestions, 0);
  const totalAttempts = domainStats.reduce((s, d) => s + d.attempts, 0);
  const totalCorrect = domainStats.reduce((s, d) => s + d.correct, 0);
  const overallAccuracy =
    totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;
  const latestMock = progress.mockHistory[0] ?? null;

  const readinessStyles: Record<
    ExamReadinessSummary['status'],
    { badge: string; stroke: string; glow: string }
  > = {
    UNCALIBRATED: {
      badge: 'border-[#7BC0C9]/30 bg-[#4F6163]/45 text-[#D4E6E8]',
      stroke: '#7A9396',
      glow: 'rgba(123, 192, 201, 0.3)',
    },
    'NOT READY': {
      badge: 'border-rose-400/45 bg-rose-500/15 text-rose-200',
      stroke: '#fb7185',
      glow: 'rgba(251, 113, 133, 0.45)',
    },
    BORDERLINE: {
      badge: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
      stroke: '#f5b942',
      glow: 'rgba(245, 185, 66, 0.45)',
    },
    'EXAM READY': {
      badge: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200',
      stroke: '#2dd4a2',
      glow: 'rgba(45, 212, 162, 0.45)',
    },
    'ZEEBE WHISPERER': {
      badge: 'border-[#67EBFC]/55 bg-[#67EBFC]/15 text-[#67EBFC]',
      stroke: '#67EBFC',
      glow: 'rgba(103, 235, 252, 0.55)',
    },
  };

  const ringStyle = readinessStyles[readiness.status];
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringPercent =
    readiness.status === 'UNCALIBRATED' ? 0 : Math.max(0, Math.min(100, readiness.weightedScore));
  const ringOffset = ringCircumference * (1 - ringPercent / 100);

  const handleExportProgress = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zeebe-drill-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setIoNotice({ kind: 'ok', text: 'Exported progress JSON to your downloads.' });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        const sanitized = sanitizeProgress(parsed);
        if (!sanitized.ok) {
          throw new Error(sanitized.error);
        }
        onImportProgress(sanitized.progress);
        setIoNotice({ kind: 'ok', text: `Imported progress from ${file.name}.` });
      } catch (err) {
        setIoNotice({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Failed to parse JSON file.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleReset = () => {
    if (
      window.confirm(
        'Wipe all drill stats, mock history, and Graveyard entries? Custom imported questions will also be cleared unless you exported first.'
      )
    ) {
      onResetProgress();
      setIoNotice({ kind: 'ok', text: 'Local progress wiped clean.' });
    }
  };

  return (
    <div className="space-y-10">
      {/* Open-Canvas Hero Header + Radial Exam Readiness Ring */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pt-1">
        <div className="space-y-3.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] px-2.5 py-1 rounded-full bg-cyan-500/10 text-[#67EBFC] border border-cyan-400/25">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" aria-hidden="true" />
              Camunda 8.8 · C8-CP-DV
            </span>
            <span
              className={`font-mono text-[11px] font-semibold uppercase tracking-[0.1em] px-2.5 py-1 rounded-full border ${ringStyle.badge}`}
            >
              {readiness.status}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-50 leading-[1.15]">
            Domain Mastery Dashboard
          </h1>

          <p className="text-[15px] text-[#B2C9CC] leading-relaxed max-w-xl">
            {readiness.verdict}
          </p>
        </div>

        {/* Radial Exam Readiness Gauge */}
        <div className="surface-card rounded-2xl px-6 py-5 flex items-center gap-5 shrink-0 self-start lg:self-auto">
          <div className="relative w-24 h-24 shrink-0">
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="w-full h-full -rotate-90"
              style={{ filter: `drop-shadow(0 0 12px ${ringStyle.glow})` }}
            >
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="7"
              />
              {/* 65% passing threshold tick mark */}
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="7"
                strokeDasharray={`1.5 ${ringCircumference}`}
                strokeDashoffset={-ringCircumference * 0.65}
              />
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke={ringStyle.stroke}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-mono font-bold text-zinc-50 leading-none">
                {readiness.status === 'UNCALIBRATED' ? '—' : `${readiness.weightedScore}%`}
              </span>
              <span className="text-[9px] font-mono uppercase tracking-widest text-[#8EA6A9] mt-1">
                ready
              </span>
            </div>
          </div>

          <div className="space-y-1.5 pr-1">
            <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#B2C9CC]">
              Exam Readiness
            </div>
            <div className="text-sm font-medium text-zinc-200">
              Pass bar: <span className="font-mono text-[#67EBFC]">65%</span> (39 / 60)
            </div>
            <div className="text-xs font-mono text-[#8EA6A9]">
              75 min · 8 official domains
            </div>
          </div>
        </div>
      </section>

      {/* Primary Launchpad Cards (No Outer Box!) */}
      <section aria-label="Quick launch modes" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onLaunchDrill('weakest')}
          className="group relative overflow-hidden rounded-2xl border border-[#67EBFC]/45 bg-gradient-to-br from-[#67EBFC]/[0.18] via-[#27464A] to-[#233B3E] p-5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#67EBFC]/75 hover:shadow-[0_18px_40px_-14px_rgba(103,235,252,0.35)] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-xl bg-[#67EBFC]/20 border border-[#67EBFC]/40 flex items-center justify-center text-[#67EBFC]">
              <Target className="w-4 h-4" aria-hidden="true" />
            </span>
            <ArrowRight
              className="w-4 h-4 text-[#67EBFC]/80 group-hover:text-[#67EBFC] group-hover:translate-x-0.5 transition-all"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4">
            <div className="text-sm font-semibold text-[#EEF6F7]">Drill Weakest Areas</div>
            <div className="text-xs font-mono text-[#7BC0C9] mt-1 truncate">
              {readiness.weakestDomains
                .map((id) => DOMAIN_MAP[id].shortName)
                .join(' + ')}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('mock')}
          className="surface-card-interactive group rounded-2xl p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-xl bg-amber-400/12 border border-amber-400/25 flex items-center justify-center text-amber-300">
              <Timer className="w-4 h-4" aria-hidden="true" />
            </span>
            <ArrowRight
              className="w-4 h-4 text-[#8EA6A9] group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4">
            <div className="text-sm font-semibold text-zinc-100">
              {progress.activeMock ? 'Resume Active Mock' : '60-Q Mock Exam'}
            </div>
            <div className="text-xs font-mono text-[#B2C9CC] mt-1">
              {latestMock
                ? `Last: ${latestMock.percent}% (${latestMock.passed ? 'PASS' : 'FAIL'})`
                : '75m · Weighted 8.8 blueprint'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            activeGraveyardCount > 0 ? onLaunchDrill('graveyard') : onNavigate('graveyard')
          }
          className="surface-card-interactive group rounded-2xl p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-400">
              <Skull className="w-4 h-4" aria-hidden="true" />
            </span>
            <ArrowRight
              className="w-4 h-4 text-[#8EA6A9] group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4">
            <div className="text-sm font-semibold text-zinc-100">Mistake Graveyard</div>
            <div className="text-xs font-mono text-[#B2C9CC] mt-1">
              {activeGraveyardCount} active · needs 2x streak
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('challenges')}
          className="surface-card-interactive group rounded-2xl p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-xl bg-violet-400/12 border border-violet-400/25 flex items-center justify-center text-violet-300">
              <Workflow className="w-4 h-4" aria-hidden="true" />
            </span>
            <ArrowRight
              className="w-4 h-4 text-[#8EA6A9] group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4">
            <div className="text-sm font-semibold text-zinc-100">BPMN & FEEL Labs</div>
            <div className="text-xs font-mono text-[#B2C9CC] mt-1">
              {progress.completedChallenges.bpmn.length}/{BPMN_TRAP_CHALLENGES.length} BPMN ·{' '}
              {progress.completedChallenges.feel.length}/{FEEL_CHALLENGES.length} FEEL
            </div>
          </div>
        </button>
      </section>

      {/* Seamless Hairline-Divided Telemetry Ribbon */}
      <section
        aria-label="Study telemetry"
        className="surface-card rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07] overflow-hidden"
      >
        <div className="p-5 sm:p-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#8EA6A9]">
            Bank Coverage
          </div>
          <div className="text-3xl font-mono font-bold text-zinc-50 mt-2 tracking-tight">
            {totalSeen}
            <span className="text-base font-normal text-[#8EA6A9]"> / {totalQuestions}</span>
          </div>
          <div className="text-xs font-mono text-[#8EA6A9] mt-1">
            unique questions attempted
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#8EA6A9]">
            Overall Accuracy
          </div>
          <div className="text-3xl font-mono font-bold text-zinc-50 mt-2 tracking-tight">
            {overallAccuracy === null ? '—' : `${overallAccuracy}%`}
          </div>
          <div className="text-xs font-mono text-[#8EA6A9] mt-1">
            {totalCorrect} / {totalAttempts} total answers
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#8EA6A9] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            Study Streak
          </div>
          <div className="text-3xl font-mono font-bold text-zinc-50 mt-2 tracking-tight">
            {progress.streak.currentDays}d
          </div>
          <div className="text-xs font-mono text-[#8EA6A9] mt-1">
            best answer run: {progress.streak.bestSessionStreak}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#8EA6A9]">
            Mock Exams Passed
          </div>
          <div className="text-3xl font-mono font-bold text-zinc-50 mt-2 tracking-tight">
            {progress.mockHistory.filter((m) => m.passed).length}
            <span className="text-base font-normal text-[#8EA6A9]">
              {' '}
              / {progress.mockHistory.length}
            </span>
          </div>
          <div className="text-xs font-mono text-[#8EA6A9] mt-1">
            {latestMock ? `latest: ${latestMock.percent}%` : 'no mocks completed yet'}
          </div>
        </div>
      </section>

      {/* Open-Canvas Blueprint Domain Breakdown (Zero Box-in-Box!) */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-zinc-100">
              Camunda 8.8 Blueprint Domain Breakdown
            </h2>
            <p className="text-sm text-[#B2C9CC] mt-1">
              Click any domain to launch a targeted Drill session.
            </p>
          </div>
          <span className="text-xs font-mono text-[#8EA6A9]">
            Bar = mastery (accuracy × coverage) · faint track = seen
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DOMAINS.map((meta) => {
            const stat = domainStats.find((d) => d.domain === meta.id)!;
            const isWeakest = readiness.weakestDomains.includes(meta.id as DomainId);

            return (
              <button
                key={meta.id}
                type="button"
                onClick={() => onLaunchDrill(meta.id)}
                className="surface-card-interactive group text-left rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 cursor-pointer"
              >
                <div className="space-y-3">
                  {/* Top Row: Accent Dot + Domain Title + Official Blueprint Weight Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: meta.accent,
                          boxShadow: `0 0 12px ${meta.accent}99`,
                        }}
                      />
                      <span className="text-[15px] font-semibold text-zinc-100 group-hover:text-white transition-colors leading-snug">
                        {meta.name}
                      </span>
                    </div>

                    <span className="shrink-0 font-mono text-[11px] text-[#B2C9CC] px-2 py-0.5 rounded-md bg-white/[0.04] border border-[#7BC0C9]/18">
                      {meta.weight}% · {meta.mockCount}Q
                    </span>
                  </div>

                  {/* Description — full readable width, zero squeeze */}
                  <p className="text-[13px] text-[#B2C9CC] leading-relaxed line-clamp-2">
                    {meta.description}
                  </p>
                </div>

                {/* Bottom Metrics + Two-Layer Glowing Progress Bar */}
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2 font-mono">
                    <div className="flex items-center gap-2.5 text-xs">
                      <span className="text-[#B2C9CC]">
                        seen{' '}
                        <strong className="text-zinc-200 font-semibold">
                          {stat.seenQuestions}/{stat.totalQuestions}
                        </strong>
                      </span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-[#B2C9CC]">
                        mastery{' '}
                        <strong className="text-zinc-100 font-semibold">
                          {stat.masteryScore}%
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 text-xs">
                      {stat.activeGraveyardCount > 0 && (
                        <span className="text-rose-400">
                          {stat.activeGraveyardCount} graveyard
                        </span>
                      )}
                      {isWeakest && totalSeen >= 5 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] uppercase text-amber-300">
                          focus
                        </span>
                      )}
                      <span className="text-sm font-bold text-zinc-100">
                        {stat.accuracy === null ? '—' : `${stat.accuracy}%`}
                        {stat.accuracy !== null && (
                          <span className="text-[10px] font-normal text-[#8EA6A9] ml-1">
                            acc
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="relative h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full transition-all duration-300 opacity-25"
                      style={{
                        width: `${stat.coveragePercent}%`,
                        backgroundColor: meta.accent,
                      }}
                    />
                    <div
                      className="relative h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${stat.masteryScore}%`,
                        backgroundColor: meta.accent,
                        boxShadow: stat.masteryScore > 0 ? `0 0 12px ${meta.accent}88` : undefined,
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Subtle Footer Utility Bar for Local Persistence */}
      <section className="border-t border-[#7BC0C9]/18 pt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-200">
            Local-First Progress Backup
          </h2>
          <p className="text-xs text-[#8EA6A9] mt-0.5">
            Persisted automatically in browser localStorage. Export JSON to sync across machines.
          </p>
          {ioNotice && (
            <p
              className={`text-xs font-mono mt-1.5 ${
                ioNotice.kind === 'ok' ? 'text-emerald-400' : 'text-rose-400'
              }`}
              role="status"
            >
              {ioNotice.text}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportProgress}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/12 bg-white/[0.03] hover:bg-white/[0.08] text-xs font-mono text-zinc-200 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
            id="import-progress-file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/12 bg-white/[0.03] hover:bg-white/[0.08] text-xs font-mono text-zinc-200 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import JSON
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-500/25 bg-rose-500/[0.08] hover:bg-rose-500/20 text-xs font-mono text-rose-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </section>
    </div>
  );
}
