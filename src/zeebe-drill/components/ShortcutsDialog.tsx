import { Keyboard, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface ShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari light-dismiss fallback when `closedBy` is unsupported (Modern Web Guidance)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const sections = [
    {
      title: 'Global Navigation',
      items: [
        { keys: ['?', '/', '⌘K'], desc: 'Open / close this keyboard cheatsheet' },
        { keys: ['g', '1'], desc: 'Mastery Dashboard' },
        { keys: ['g', '2'], desc: 'Endless Drill Mode' },
        { keys: ['g', '3'], desc: '60-Q Mock Exam' },
        { keys: ['g', '4'], desc: 'BPMN & FEEL Micro-Challenges' },
        { keys: ['g', '5'], desc: 'Mistake Graveyard' },
        { keys: ['g', '6'], desc: 'Question Bank & JSON Importer' },
      ],
    },
    {
      title: 'Drill Mode & Challenges',
      items: [
        { keys: ['1', '–', '4'], desc: 'Select option A–D (or BPMN diagram node 1–4)' },
        { keys: ['A', '–', 'D'], desc: 'Select option A–D' },
        { keys: ['Space'], desc: 'Peek Trap Radar before answering / toggle all 3 distractors after' },
        { keys: ['Enter'], desc: 'Advance to next question / challenge' },
      ],
    },
    {
      title: 'Mock Exam Mode',
      items: [
        { keys: ['1', '–', '4'], desc: 'Mark answer A–D (can change anytime before submit)' },
        { keys: ['F'], desc: 'Flag / unflag current question for review' },
        { keys: ['←', '→'], desc: 'Previous / next question (also K / J / Enter)' },
      ],
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="shortcuts-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="p-6 space-y-5 w-[min(580px,90vw)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#7BC0C9]/20 pb-3">
          <h2
            id="shortcuts-title"
            className="text-base font-semibold text-zinc-100 flex items-center gap-2"
          >
            <Keyboard className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            Keyboard-First Command Reference
          </h2>
          <form method="dialog">
            <button
              aria-label="Close shortcuts dialog"
              className="p-1.5 rounded-lg text-[#B2C9CC] hover:text-zinc-100 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <div className="space-y-4">
          {sections.map((sec) => (
            <div key={sec.title} className="space-y-2">
              <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#B2C9CC]">
                {sec.title}
              </h3>
              <div className="space-y-1.5">
                {sec.items.map((item) => (
                  <div
                    key={item.desc}
                    className="flex items-center justify-between gap-4 py-1 text-xs"
                  >
                    <span className="text-zinc-300">{item.desc}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, idx) =>
                        k === '–' || k === '/' ? (
                          <span key={idx} className="text-[#8EA6A9]">
                            {k}
                          </span>
                        ) : (
                          <kbd key={idx}>{k}</kbd>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2 border-t border-[#7BC0C9]/20">
          <form method="dialog">
            <button
              autoFocus
              className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-mono text-zinc-200 cursor-pointer"
            >
              Close <kbd>Esc</kbd>
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
