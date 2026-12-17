export interface ShortcutGuardOptions {
  /** Allow firing even if a modal <dialog open> is currently open (default: false) */
  allowInDialog?: boolean;
  /** Allow firing with Ctrl/Meta/Alt modifiers (default: false) */
  allowModifiers?: boolean;
  /** Ignore Space/Enter when focus is on a native button/link/tab so keyboard activation isn't hijacked (default: true) */
  respectFocusedInteractive?: boolean;
}

/**
 * Shared keyboard-shortcut guard used across App, DrillView, MockExamView, and ChallengesView.
 * Prevents collisions with modals, text inputs, IME composition, browser modifier shortcuts,
 * and native Space/Enter activation on focused buttons/tabs.
 */
export function shouldIgnoreShortcut(
  e: KeyboardEvent,
  options: ShortcutGuardOptions = {}
): boolean {
  const {
    allowInDialog = false,
    allowModifiers = false,
    respectFocusedInteractive = true,
  } = options;

  if (e.defaultPrevented || e.isComposing) return true;
  if (!allowModifiers && (e.metaKey || e.ctrlKey || e.altKey)) return true;

  if (!allowInDialog && document.querySelector('dialog[open]') !== null) {
    return true;
  }

  const target = e.target as HTMLElement | null;
  if (target) {
    const tag = target.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable
    ) {
      return true;
    }

    if (
      respectFocusedInteractive &&
      (e.key === ' ' || e.key === 'Enter') &&
      target.closest('button, a[href], [role="button"], [role="tab"]') !== null
    ) {
      return true;
    }
  }

  return false;
}
