import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import type { CodeSnippet } from '../types';

interface CodeBlockProps {
  snippet: CodeSnippet;
  compact?: boolean;
}

export function CodeBlock({ snippet, compact = false }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(snippet.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="rounded-lg border border-[#7BC0C9]/20 bg-[#162628] overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#7BC0C9]/15 bg-white/[0.02]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-cyan-500/10 text-[#67EBFC] border border-cyan-500/20">
            {snippet.language}
          </span>
          {snippet.label && (
            <span className="text-xs text-[#B2C9CC] truncate font-mono">
              {snippet.label}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1 text-[11px] font-mono text-[#B2C9CC] hover:text-zinc-100 px-1.5 py-0.5 rounded hover:bg-white/5 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span className="text-emerald-400">copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>copy</span>
            </>
          )}
        </button>
      </div>
      <pre
        className={`m-0 overflow-x-auto font-mono text-zinc-200 leading-relaxed ${
          compact ? 'p-3 text-xs' : 'p-3.5 text-[12.5px]'
        }`}
      >
        <code>{snippet.code}</code>
      </pre>
    </div>
  );
}
