import { useEffect, useRef } from 'react';

export type KeyMap = Record<string, () => void>;

const isTyping = (el: Element | null) => el?.matches('input, textarea, select, [contenteditable]') ?? false;
const isPressable = (el: Element | null) => el?.matches('button, a[href], summary, [role="button"]') ?? false;

/** Keys are matched against `event.key` in lower case. "?" and arrows work as-is. */
export function useKeys(map: KeyMap): void {
  const latest = useRef(map);
  latest.current = map;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('dialog[open]') || isTyping(document.activeElement)) return;
      const key = event.key === ' ' ? 'space' : event.key.toLowerCase();
      // A focused button keeps its native Enter and Space.
      if ((key === 'enter' || key === 'space') && isPressable(document.activeElement)) return;
      const action = latest.current[key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
