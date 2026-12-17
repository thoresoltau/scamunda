import {
  Check,
  Copy,
  Database,
  PlusCircle,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { validateImportedQuestions } from '../lib/storage';
import { DOMAINS, DOMAIN_MAP, type DomainId, type Question } from '../types';

interface BankManagerViewProps {
  allQuestions: Question[];
  seededQuestions: Question[];
  customQuestions: Question[];
  onAddCustomQuestions: (qs: Question[]) => void;
  onRemoveCustomQuestion: (id: string) => void;
}

const SAMPLE_SCHEMA_JSON = `[
  {
    "id": "custom-config-01",
    "domain": "config",
    "topic": "Signal vs Message",
    "difficulty": "brutal",
    "c7Trap": false,
    "prompt": "Your scenario prompt here...",
    "options": [
      { "label": "A", "text": "Option A", "rationale": "Why A is right/wrong in Zeebe." },
      { "label": "B", "text": "Option B", "rationale": "Why B is right/wrong in Zeebe." },
      { "label": "C", "text": "Option C", "rationale": "Why C is right/wrong in Zeebe." },
      { "label": "D", "text": "Option D", "rationale": "Why D is right/wrong in Zeebe." }
    ],
    "correctIndex": 0,
    "trapSummary": {
      "trap": "What most devs assume.",
      "reality": "What Zeebe actually does."
    }
  }
]`;

const LLM_PROMPT_TEMPLATE = `Generate 10 brutal, scenario-based Camunda 8.8 Certified Professional Developer exam questions as a strict JSON array matching this schema.
Allowed "domain" values (official 8.8 blueprint): "modeling", "config", "dmn", "forms", "connectors", "extensions", "ops", "devenv".
Tone: direct, peer-level senior engineer, zero fluff, focus strictly on Zeebe execution semantics, C7-vs-C8 traps, and edge cases.
Every option MUST explain why it is right (in Zeebe) or why the distractor is wrong.

Schema example:
${SAMPLE_SCHEMA_JSON}`;

export function BankManagerView({
  allQuestions,
  seededQuestions,
  customQuestions,
  onAddCustomQuestions,
  onRemoveCustomQuestion,
}: BankManagerViewProps) {
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState<DomainId | 'all'>('all');
  const [jsonInput, setJsonInput] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'ok' | 'err';
    messages: string[];
  } | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const customIds = useMemo(
    () => new Set(customQuestions.map((q) => q.id)),
    [customQuestions]
  );

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return allQuestions.filter((q) => {
      if (domainFilter !== 'all' && q.domain !== domainFilter) return false;
      if (!qLower) return true;
      return (
        q.prompt.toLowerCase().includes(qLower) ||
        q.topic.toLowerCase().includes(qLower) ||
        q.id.toLowerCase().includes(qLower)
      );
    });
  }, [allQuestions, domainFilter, search]);

  const handleImportSubmit = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      const { valid, errors } = validateImportedQuestions(parsed);
      if (valid.length === 0 && errors.length === 0) {
        setImportFeedback({
          kind: 'err',
          messages: ['JSON array is empty — no questions imported.'],
        });
        return;
      }
      if (errors.length > 0 && valid.length === 0) {
        setImportFeedback({ kind: 'err', messages: errors });
        return;
      }
      if (valid.length > 0) {
        onAddCustomQuestions(valid);
        setJsonInput('');
        setImportFeedback({
          kind: 'ok',
          messages: [
            `Imported ${valid.length} question${valid.length === 1 ? '' : 's'} into your local bank!`,
            ...errors,
          ],
        });
      }
    } catch (err) {
      setImportFeedback({
        kind: 'err',
        messages: [
          `JSON parse failed: ${err instanceof Error ? err.message : String(err)}`,
        ],
      });
    }
  };

  const handleCopyPrompt = () => {
    void navigator.clipboard?.writeText(LLM_PROMPT_TEMPLATE);
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 flex items-center gap-2">
            <Database className="w-5 h-5 text-cyan-400" aria-hidden="true" />
            Question Bank & JSON Importer
          </h1>
          <p className="text-sm text-[#B2C9CC] mt-0.5">
            {seededQuestions.length} seeded Camunda 8.8 questions + {customQuestions.length} custom questions ={' '}
            <strong className="text-zinc-200">{allQuestions.length} total</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyPrompt}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-violet-500/35 bg-violet-500/15 hover:bg-violet-500/25 text-xs font-mono text-violet-200 cursor-pointer"
        >
          {copiedPrompt ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              Copied LLM Generator Prompt!
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Copy LLM Question-Generator Prompt
            </>
          )}
        </button>
      </div>

      {/* Add / Import JSON Panel */}
      <section className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="custom-q-json"
            className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            Import Custom Questions (JSON Array)
          </label>
          <button
            type="button"
            onClick={() => setJsonInput(SAMPLE_SCHEMA_JSON)}
            className="inline-flex items-center gap-1 text-xs font-mono text-[#67EBFC] hover:underline cursor-pointer"
          >
            <Copy className="w-3 h-3" aria-hidden="true" />
            Load schema example
          </button>
        </div>

        <textarea
          id="custom-q-json"
          value={jsonInput}
          onChange={(e) => setJsonInput(e.target.value)}
          rows={6}
          spellCheck={false}
          placeholder="Paste a JSON array of questions here (use 'Copy LLM Question-Generator Prompt' above to mint 20 more in seconds)..."
          className="w-full rounded-lg border border-[#7BC0C9]/20 bg-[#162628] p-3 font-mono text-xs text-zinc-200"
        />

        {importFeedback && (
          <div
            className={`rounded-lg border p-3 text-xs font-mono space-y-1 ${
              importFeedback.kind === 'ok'
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
            }`}
            role="status"
          >
            {importFeedback.messages.map((m, i) => (
              <div key={i}>{m}</div>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={!jsonInput.trim()}
            onClick={handleImportSubmit}
            className="px-4 py-2 rounded-lg bg-[#67EBFC] text-[#142325] font-semibold text-xs hover:bg-[#8BF2FF] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Validate & Add to Bank
          </button>
        </div>
      </section>

      {/* Search & Browse Bank */}
      <section className="rounded-xl border border-[#7BC0C9]/20 bg-[#253B3E] p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <label htmlFor="bank-search" className="visually-hidden">
              Search questions
            </label>
            <Search
              className="w-4 h-4 text-[#8EA6A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="bank-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by topic, keyword, or question ID..."
              className="w-full rounded-lg border border-[#7BC0C9]/20 bg-[#162628] pl-9 pr-3 py-2 text-xs text-zinc-100"
            />
          </div>

          <label htmlFor="bank-domain" className="visually-hidden">
            Filter by domain
          </label>
          <select
            id="bank-domain"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value as DomainId | 'all')}
            className="rounded-lg border border-[#7BC0C9]/20 bg-[#162628] px-3 py-2 text-xs font-mono text-zinc-200"
          >
            <option value="all">All Domains ({allQuestions.length})</option>
            {DOMAINS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.shortName} ({allQuestions.filter((q) => q.domain === d.id).length})
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs font-mono text-[#8EA6A9]">
          Showing {filtered.length} of {allQuestions.length} questions
        </div>

        <ul className="divide-y divide-white/[0.06] max-h-[480px] overflow-y-auto pr-1">
          {filtered.map((q) => {
            const meta = DOMAIN_MAP[q.domain];
            const isCustom = customIds.has(q.id);
            return (
              <li key={q.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span className="text-[#8EA6A9]">#{q.id}</span>
                    <span style={{ color: meta.accent }}>{meta.shortName}</span>
                    <span className="text-zinc-300 font-semibold">{q.topic}</span>
                    {isCustom && (
                      <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px]">
                        custom
                      </span>
                    )}
                    {q.c7Trap && (
                      <span className="px-1.5 py-0.2 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30 text-[10px]">
                        C7→C8
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#B2C9CC] line-clamp-2">{q.prompt}</p>
                </div>
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => onRemoveCustomQuestion(q.id)}
                    aria-label={`Remove custom question ${q.id}`}
                    className="p-1.5 rounded text-[#8EA6A9] hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
