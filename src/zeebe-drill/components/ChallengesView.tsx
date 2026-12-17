import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Play,
  RotateCcw,
  Terminal,
  Workflow,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BPMN_TRAP_CHALLENGES } from '../data/challenges/bpmnTraps';
import { FEEL_CHALLENGES } from '../data/challenges/feelChallenges';
import { deepEqualFeel, evalFeelExpression, formatFeelValue } from '../lib/feel';
import { shouldIgnoreShortcut } from '../lib/keyboard';
import { BpmnDiagram } from './BpmnDiagram';
import { CodeBlock } from './CodeBlock';

const DEFAULT_SANDBOX_CONTEXT = JSON.stringify(
  {
    order: {
      id: 'ORD-88',
      discount: null,
      items: [
        { sku: 'ZEEBE-NODE', price: 40 },
        { sku: 'STICKER', price: 5 },
        { sku: 'RAFT-BOOK', price: 25 },
      ],
    },
    createdAt: '2026-01-31',
  },
  null,
  2
);

interface ChallengesViewProps {
  completedBpmn: string[];
  completedFeel: string[];
  onCompleteBpmn: (id: string) => void;
  onCompleteFeel: (id: string) => void;
}

type ArenaTab = 'bpmn' | 'feel-quiz' | 'feel-sandbox';

export function ChallengesView({
  completedBpmn,
  completedFeel,
  onCompleteBpmn,
  onCompleteFeel,
}: ChallengesViewProps) {
  const [tab, setTab] = useState<ArenaTab>('bpmn');

  // BPMN Trap state
  const [bpmnIdx, setBpmnIdx] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const bpmnChallenge = BPMN_TRAP_CHALLENGES[bpmnIdx];

  // FEEL Quiz state
  const [feelIdx, setFeelIdx] = useState(0);
  const feelChallenge = FEEL_CHALLENGES[feelIdx];
  const [selectedFeelOpt, setSelectedFeelOpt] = useState<number | null>(null);
  const [feelDraft, setFeelDraft] = useState(FEEL_CHALLENGES[0].starterExpression);
  const [showSolution, setShowSolution] = useState(false);

  // Freeplay FEEL Sandbox state
  const [sandboxExpr, setSandboxExpr] = useState(
    'for i in order.items[price >= 20] return { sku: i.sku, taxed: decimal(i.price * 1.19, 2) }'
  );
  const [sandboxContextStr, setSandboxContextStr] = useState(DEFAULT_SANDBOX_CONTEXT);
  const [sandboxMode, setSandboxMode] = useState<'expression' | 'unary'>('expression');

  const selectBpmnChallenge = useCallback((nextIndex: number) => {
    const wrapped = (nextIndex + BPMN_TRAP_CHALLENGES.length) % BPMN_TRAP_CHALLENGES.length;
    setBpmnIdx(wrapped);
    setSelectedNodeId(null);
  }, []);

  const selectFeelChallenge = useCallback((nextIndex: number) => {
    const wrapped = (nextIndex + FEEL_CHALLENGES.length) % FEEL_CHALLENGES.length;
    setFeelIdx(wrapped);
    setSelectedFeelOpt(null);
    setFeelDraft(FEEL_CHALLENGES[wrapped].starterExpression);
    setShowSolution(false);
  }, []);

  const handleSelectBpmnNode = useCallback(
    (nodeId: string) => {
      if (selectedNodeId !== null) return;
      setSelectedNodeId(nodeId);
      if (nodeId === bpmnChallenge.correctNodeId) {
        onCompleteBpmn(bpmnChallenge.id);
      }
    },
    [bpmnChallenge.correctNodeId, bpmnChallenge.id, onCompleteBpmn, selectedNodeId]
  );

  // Keyboard shortcuts inside Challenges view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreShortcut(e)) return;

      if (tab === 'bpmn') {
        if (selectedNodeId === null && ['1', '2', '3', '4'].includes(e.key)) {
          const matchingNode = bpmnChallenge.nodes.find((n) => n.hotkey === e.key);
          if (matchingNode) {
            e.preventDefault();
            handleSelectBpmnNode(matchingNode.id);
          }
        } else if (e.key === 'Enter' && selectedNodeId !== null) {
          e.preventDefault();
          selectBpmnChallenge(bpmnIdx + 1);
        }
      } else if (tab === 'feel-quiz' && feelChallenge.mode === 'predict') {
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
        if (selectedFeelOpt === null && lower in keyMap) {
          e.preventDefault();
          const idx = keyMap[lower];
          setSelectedFeelOpt(idx);
          if (idx === feelChallenge.correctOptionIndex) {
            onCompleteFeel(feelChallenge.id);
          }
        } else if (e.key === 'Enter' && selectedFeelOpt !== null) {
          e.preventDefault();
          selectFeelChallenge(feelIdx + 1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    bpmnChallenge.nodes,
    bpmnIdx,
    feelChallenge.correctOptionIndex,
    feelChallenge.id,
    feelChallenge.mode,
    feelIdx,
    handleSelectBpmnNode,
    onCompleteFeel,
    selectBpmnChallenge,
    selectFeelChallenge,
    selectedFeelOpt,
    selectedNodeId,
    tab,
  ]);

  // Evaluate live FEEL fix test cases
  const fixTestResults = useMemo(() => {
    if (feelChallenge.mode !== 'fix' || !feelChallenge.testCases) return null;
    return feelChallenge.testCases.map((tc) => {
      const res = evalFeelExpression(feelDraft, tc.context);
      const passed = res.ok && deepEqualFeel(res.value, tc.expected);
      return { ...tc, res, passed };
    });
  }, [feelChallenge, feelDraft]);

  const allFixTestsPassed = Boolean(
    fixTestResults && fixTestResults.length > 0 && fixTestResults.every((r) => r.passed)
  );

  useEffect(() => {
    if (allFixTestsPassed && feelChallenge.mode === 'fix') {
      onCompleteFeel(feelChallenge.id);
    }
  }, [allFixTestsPassed, feelChallenge.id, feelChallenge.mode, onCompleteFeel]);

  // Evaluate live Freeplay Sandbox
  const sandboxEval = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(sandboxContextStr);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          jsonError: 'Context must be a JSON object (e.g., { "amount": 100 }).',
          result: null,
        };
      }
      return {
        jsonError: null as string | null,
        result: evalFeelExpression(
          sandboxExpr,
          parsed as Record<string, unknown>,
          sandboxMode
        ),
      };
    } catch (err) {
      return {
        jsonError: err instanceof Error ? err.message : 'Invalid JSON context',
        result: null,
      };
    }
  }, [sandboxContextStr, sandboxExpr, sandboxMode]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Interactive Micro-Challenges
          </h1>
          <p className="text-sm text-[#B2C9CC] mt-0.5">
            Break the multiple-choice monotony. Hunt live BPMN deadlocks and wrestle the real Camunda FEEL engine.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Challenge modes"
          className="inline-flex rounded-lg border border-[#7BC0C9]/20 bg-[#253B3E] p-1 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'bpmn'}
            onClick={() => setTab('bpmn')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tab === 'bpmn'
                ? 'bg-[#67EBFC]/15 text-[#67EBFC] border border-cyan-500/30'
                : 'text-[#B2C9CC] hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" aria-hidden="true" />
            BPMN Spot-the-Trap ({completedBpmn.length}/{BPMN_TRAP_CHALLENGES.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'feel-quiz'}
            onClick={() => setTab('feel-quiz')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tab === 'feel-quiz'
                ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30'
                : 'text-[#B2C9CC] hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            FEEL Quiz ({completedFeel.length}/{FEEL_CHALLENGES.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'feel-sandbox'}
            onClick={() => setTab('feel-sandbox')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tab === 'feel-sandbox'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'text-[#B2C9CC] hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            FEEL Live REPL
          </button>
        </div>
      </div>

      {/* TAB 1: BPMN SPOT-THE-TRAP */}
      {tab === 'bpmn' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] px-4 py-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-cyan-500/10 text-[#67EBFC] border border-cyan-500/20">
                {bpmnChallenge.tag}
              </span>
              <h2 className="text-sm font-semibold text-zinc-100">
                #{bpmnIdx + 1}: {bpmnChallenge.title}
              </h2>
              {completedBpmn.includes(bpmnChallenge.id) && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  solved
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => selectBpmnChallenge(bpmnIdx - 1)}
                aria-label="Previous BPMN trap"
                className="p-1.5 rounded-md border border-[#7BC0C9]/20 text-[#B2C9CC] hover:text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs text-[#B2C9CC] px-1.5">
                {bpmnIdx + 1} / {BPMN_TRAP_CHALLENGES.length}
              </span>
              <button
                type="button"
                onClick={() => selectBpmnChallenge(bpmnIdx + 1)}
                aria-label="Next BPMN trap"
                className="p-1.5 rounded-md border border-[#7BC0C9]/20 text-[#B2C9CC] hover:text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 space-y-4">
            <p className="text-sm text-zinc-200 leading-relaxed">{bpmnChallenge.scenario}</p>
            <p className="text-xs font-mono text-[#67EBFC]">{bpmnChallenge.question}</p>

            <BpmnDiagram
              challenge={bpmnChallenge}
              selectedNodeId={selectedNodeId}
              onSelectNode={handleSelectBpmnNode}
            />

            {bpmnChallenge.configSnippet && (
              <CodeBlock snippet={bpmnChallenge.configSnippet} compact />
            )}

            {/* Quick keyboard/click buttons mirroring clickable SVG nodes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {bpmnChallenge.nodes
                .filter((n) => n.clickable)
                .map((n) => {
                  const isSelected = selectedNodeId === n.id;
                  const isCorrect = n.id === bpmnChallenge.correctNodeId;
                  const revealed = selectedNodeId !== null;
                  let btnClass =
                    'border-[#7BC0C9]/20 bg-white/[0.02] hover:bg-white/[0.06] text-zinc-200';
                  if (revealed && isCorrect) {
                    btnClass = 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200';
                  } else if (revealed && isSelected && !isCorrect) {
                    btnClass = 'border-rose-500/50 bg-rose-500/15 text-rose-200';
                  }

                  return (
                    <button
                      key={n.id}
                      type="button"
                      disabled={revealed}
                      onClick={() => handleSelectBpmnNode(n.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${btnClass}`}
                    >
                      <kbd>{n.hotkey}</kbd>
                      <span className="truncate font-medium">{n.label}</span>
                    </button>
                  );
                })}
            </div>

            <div aria-live="polite">
              {selectedNodeId !== null && (
                <div className="space-y-3 pt-2 border-t border-[#7BC0C9]/20">
                <div
                  className={`rounded-lg border p-3.5 text-sm ${
                    selectedNodeId === bpmnChallenge.correctNodeId
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    {selectedNodeId === bpmnChallenge.correctNodeId ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                        <span>Trap neutralized.</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-400" aria-hidden="true" />
                        <span>Wrong element.</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed opacity-95">
                    {bpmnChallenge.nodeFeedback[selectedNodeId]}
                  </p>
                  {selectedNodeId !== bpmnChallenge.correctNodeId && (
                    <p className="text-xs leading-relaxed mt-2 pt-2 border-t border-[#7BC0C9]/20 text-emerald-200">
                      <span className="font-mono font-semibold">Actual Culprit: </span>
                      {bpmnChallenge.nodeFeedback[bpmnChallenge.correctNodeId]}
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-[#7BC0C9]/20 bg-[#162628] p-3.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#B2C9CC] mb-2">
                    Zeebe Partition Execution Trace
                  </div>
                  <ol className="space-y-1.5 text-xs font-mono text-zinc-300 list-decimal list-inside">
                    {bpmnChallenge.zeebeTrace.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ol>
                  <p className="mt-3 pt-2.5 border-t border-[#7BC0C9]/20 text-xs text-amber-200/90">
                    <span className="font-mono font-semibold uppercase text-amber-400">
                      Exam Rule:{' '}
                    </span>
                    {bpmnChallenge.ruleSummary}
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-[#B2C9CC] hover:text-zinc-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset diagram
                  </button>
                  <button
                    type="button"
                    onClick={() => selectBpmnChallenge(bpmnIdx + 1)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#67EBFC] text-[#142325] font-semibold text-xs hover:bg-[#8BF2FF] transition-colors cursor-pointer"
                  >
                    Next Trap <kbd>Enter</kbd>
                  </button>
                </div>
              </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FEEL QUIZ (PREDICT & FIX) */}
      {tab === 'feel-quiz' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] px-4 py-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span
                className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded border ${
                  feelChallenge.mode === 'predict'
                    ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {feelChallenge.mode === 'predict' ? 'PREDICT OUTPUT' : 'FIX EXPRESSION'}
              </span>
              <span className="font-mono text-[11px] text-[#B2C9CC]">{feelChallenge.tag}</span>
              <h2 className="text-sm font-semibold text-zinc-100">
                #{feelIdx + 1}: {feelChallenge.title}
              </h2>
              {completedFeel.includes(feelChallenge.id) && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  solved
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => selectFeelChallenge(feelIdx - 1)}
                aria-label="Previous FEEL challenge"
                className="p-1.5 rounded-md border border-[#7BC0C9]/20 text-[#B2C9CC] hover:text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs text-[#B2C9CC] px-1.5">
                {feelIdx + 1} / {FEEL_CHALLENGES.length}
              </span>
              <button
                type="button"
                onClick={() => selectFeelChallenge(feelIdx + 1)}
                aria-label="Next FEEL challenge"
                className="p-1.5 rounded-md border border-[#7BC0C9]/20 text-[#B2C9CC] hover:text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 space-y-4">
            <p className="text-sm text-zinc-200 leading-relaxed">{feelChallenge.scenario}</p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <CodeBlock
                snippet={{
                  language: 'json',
                  label: 'Input Context Variables',
                  code: JSON.stringify(feelChallenge.contextJson, null, 2),
                }}
                compact
              />
              {feelChallenge.mode === 'predict' ? (
                <CodeBlock
                  snippet={{
                    language: 'feel',
                    label: 'FEEL Expression',
                    code: `=${feelChallenge.starterExpression}`,
                  }}
                  compact
                />
              ) : (
                <div className="rounded-lg border border-[#7BC0C9]/20 bg-[#162628] p-3 flex flex-col">
                  <label
                    htmlFor="feel-fix-input"
                    className="text-[11px] font-mono uppercase tracking-wider text-amber-300 mb-2"
                  >
                    Edit FEEL Expression (live evaluated by feelin)
                  </label>
                  <textarea
                    id="feel-fix-input"
                    value={feelDraft}
                    onChange={(e) => setFeelDraft(e.target.value)}
                    rows={4}
                    spellCheck={false}
                    className="w-full flex-1 rounded-md border border-[#7BC0C9]/20 bg-[#253B3E] px-3 py-2 font-mono text-xs text-zinc-100 resize-y"
                  />
                  <div className="flex items-center justify-between mt-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFeelDraft(feelChallenge.starterExpression)}
                      className="text-[11px] font-mono text-[#B2C9CC] hover:text-zinc-200 cursor-pointer"
                    >
                      Reset starter
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSolution((prev) => !prev);
                      }}
                      className="text-[11px] font-mono text-violet-300 hover:text-violet-200 cursor-pointer"
                    >
                      {showSolution ? 'Hide reference solution' : 'Reveal solution'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Predict mode options */}
            {feelChallenge.mode === 'predict' && feelChallenge.options && (
              <div className="space-y-2.5">
                {feelChallenge.options.map((opt, idx) => {
                  const answered = selectedFeelOpt !== null;
                  const isCorrect = idx === feelChallenge.correctOptionIndex;
                  const isChosen = idx === selectedFeelOpt;
                  let cls =
                    'border-[#7BC0C9]/20 bg-[#2D474A] hover:border-white/20 text-zinc-200';
                  if (answered && isCorrect) {
                    cls = 'border-emerald-500/50 bg-emerald-500/12 text-emerald-100';
                  } else if (answered && isChosen && !isCorrect) {
                    cls = 'border-rose-500/50 bg-rose-500/12 text-rose-100';
                  }

                  return (
                    <button
                      key={opt.label}
                      type="button"
                      disabled={answered}
                      onClick={() => {
                        setSelectedFeelOpt(idx);
                        if (isCorrect) onCompleteFeel(feelChallenge.id);
                      }}
                      className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      <div className="flex items-center gap-3">
                        <kbd>{opt.label}</kbd>
                        <code className="text-xs sm:text-sm font-mono">{opt.valueDisplay}</code>
                      </div>
                      {answered && (
                        <p className="mt-2 pl-8 text-xs text-zinc-300 leading-relaxed">
                          {opt.rationale}
                        </p>
                      )}
                    </button>
                  );
                })}

                {selectedFeelOpt !== null && (
                  <div className="flex items-center justify-between pt-2">
                    <p className="text-xs text-[#B2C9CC]">
                      Verified live by <code className="text-[#67EBFC]">feelin</code>:{' '}
                      <code className="text-emerald-300">
                        {evalFeelExpression(
                          feelChallenge.starterExpression,
                          feelChallenge.contextJson
                        ).formatted}
                      </code>
                    </p>
                    <button
                      type="button"
                      onClick={() => selectFeelChallenge(feelIdx + 1)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-violet-500 text-zinc-950 font-semibold text-xs hover:bg-violet-400 transition-colors cursor-pointer"
                    >
                      Next FEEL Challenge <kbd>Enter</kbd>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Fix mode live test assertions */}
            {feelChallenge.mode === 'fix' && fixTestResults && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#B2C9CC]">
                    Live Test Assertions
                  </span>
                  {allFixTestsPassed ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      All {fixTestResults.length} test cases passed!
                    </span>
                  ) : (
                    <span className="text-xs font-mono text-amber-300">
                      {fixTestResults.filter((r) => r.passed).length}/{fixTestResults.length}{' '}
                      passing
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {fixTestResults.map((tr, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg border p-3 text-xs font-mono ${
                        tr.passed
                          ? 'border-emerald-500/30 bg-emerald-500/10'
                          : 'border-[#7BC0C9]/20 bg-[#162628]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={tr.passed ? 'text-emerald-300' : 'text-zinc-200'}>
                          {tr.passed ? 'PASS' : 'FAIL'} · {tr.name}
                        </span>
                        <span className="text-[#B2C9CC]">
                          expected: <span className="text-zinc-200">{formatFeelValue(tr.expected)}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 text-[#B2C9CC]">
                        actual:{' '}
                        <span className={tr.passed ? 'text-emerald-300' : 'text-rose-300'}>
                          {tr.res.ok ? tr.res.formatted : tr.res.error}
                        </span>
                      </div>
                      {tr.res.warnings.length > 0 && (
                        <div className="mt-1 text-amber-300/90 text-[11px]">
                          FEEL warning: {tr.res.warnings.join('; ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {showSolution && (
                  <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono uppercase text-violet-300">
                        Reference Solution
                      </span>
                      <button
                        type="button"
                        onClick={() => setFeelDraft(feelChallenge.solutionExpression)}
                        className="text-[11px] font-mono text-[#67EBFC] hover:underline cursor-pointer"
                      >
                        Load into editor
                      </button>
                    </div>
                    <code className="block font-mono text-xs text-zinc-100">
                      {feelChallenge.solutionExpression}
                    </code>
                    <p className="text-xs text-zinc-300">{feelChallenge.explanation}</p>
                  </div>
                )}

                {allFixTestsPassed && (
                  <div className="flex items-center justify-between pt-2 border-t border-[#7BC0C9]/20">
                    <p className="text-xs text-zinc-300">{feelChallenge.explanation}</p>
                    <button
                      type="button"
                      onClick={() => selectFeelChallenge(feelIdx + 1)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-zinc-950 font-semibold text-xs hover:bg-emerald-400 cursor-pointer shrink-0"
                    >
                      Next Challenge
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: FREEPLAY FEEL REPL */}
      {tab === 'feel-sandbox' && (
        <div className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Live Camunda FEEL REPL (powered by <code className="text-[#67EBFC]">feelin</code>)
              </h2>
              <p className="text-xs text-[#B2C9CC] mt-0.5">
                Test arbitrary BPMN/DMN FEEL expressions and unary tests offline with real null-propagation warnings.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#7BC0C9]/20 bg-[#162628] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setSandboxMode('expression');
                  setSandboxContextStr(DEFAULT_SANDBOX_CONTEXT);
                }}
                className={`px-2.5 py-1 text-xs font-mono rounded-md cursor-pointer ${
                  sandboxMode === 'expression'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-[#B2C9CC] hover:text-zinc-200'
                }`}
              >
                Expression
              </button>
              <button
                type="button"
                onClick={() => {
                  setSandboxMode('unary');
                  setSandboxExpr('[10..50), 100');
                  setSandboxContextStr('{\n  "?": 25\n}');
                }}
                className={`px-2.5 py-1 text-xs font-mono rounded-md cursor-pointer ${
                  sandboxMode === 'unary'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-[#B2C9CC] hover:text-zinc-200'
                }`}
              >
                DMN Unary Test
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="sandbox-expr"
                  className="block text-[11px] font-mono uppercase tracking-wider text-[#B2C9CC] mb-1.5"
                >
                  {sandboxMode === 'expression'
                    ? 'FEEL Expression (leading = optional)'
                    : 'DMN Unary Test (binds "?" from context)'}
                </label>
                <textarea
                  id="sandbox-expr"
                  value={sandboxExpr}
                  onChange={(e) => setSandboxExpr(e.target.value)}
                  rows={4}
                  spellCheck={false}
                  className="w-full rounded-lg border border-[#7BC0C9]/20 bg-[#162628] p-3 font-mono text-xs text-[#9FF3FE]"
                />
              </div>

              <div>
                <label
                  htmlFor="sandbox-ctx"
                  className="block text-[11px] font-mono uppercase tracking-wider text-[#B2C9CC] mb-1.5"
                >
                  Process Variables Context (JSON)
                </label>
                <textarea
                  id="sandbox-ctx"
                  value={sandboxContextStr}
                  onChange={(e) => setSandboxContextStr(e.target.value)}
                  rows={9}
                  spellCheck={false}
                  className="w-full rounded-lg border border-[#7BC0C9]/20 bg-[#162628] p-3 font-mono text-xs text-zinc-200"
                />
              </div>
            </div>

            <div className="flex flex-col rounded-lg border border-[#7BC0C9]/20 bg-[#162628] p-4">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#B2C9CC] mb-3">
                <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                Evaluated Output
              </div>

              {sandboxEval.jsonError ? (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-mono text-rose-200">
                  JSON Context Error: {sandboxEval.jsonError}
                </div>
              ) : sandboxEval.result && !sandboxEval.result.ok ? (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-mono text-rose-200">
                  FEEL Syntax Error: {sandboxEval.result.error}
                </div>
              ) : (
                <div className="space-y-3 flex-1">
                  <pre className="m-0 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] p-3 font-mono text-xs text-emerald-200 overflow-x-auto">
                    {sandboxEval.result?.formatted}
                  </pre>

                  {sandboxEval.result && sandboxEval.result.warnings.length > 0 && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Zeebe FEEL Warnings (potential incident in gateways!)
                      </div>
                      <ul className="list-disc list-inside text-xs font-mono text-amber-200/90 space-y-0.5">
                        {sandboxEval.result.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-[#7BC0C9]/20 flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Null math',
                    expr: 'order.items[1].price - order.discount > 10',
                    mode: 'expression' as const,
                  },
                  {
                    label: 'Date + P1M',
                    expr: 'date(createdAt) + duration("P1M")',
                    mode: 'expression' as const,
                  },
                  {
                    label: '1-based index',
                    expr: '{ zero: order.items[0], first: order.items[1].sku, last: order.items[-1].sku }',
                    mode: 'expression' as const,
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setSandboxMode(preset.mode);
                      setSandboxExpr(preset.expr);
                      setSandboxContextStr(DEFAULT_SANDBOX_CONTEXT);
                    }}
                    className="px-2 py-1 rounded border border-[#7BC0C9]/20 bg-white/[0.03] hover:bg-white/[0.08] text-[11px] font-mono text-zinc-300 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
