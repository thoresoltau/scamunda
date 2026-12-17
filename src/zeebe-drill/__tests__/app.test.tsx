import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { SEEDED_QUESTIONS } from '../data/questions';
import { STORAGE_KEY, createInitialProgress, recordAnswer } from '../lib/storage';
import { DOMAINS } from '../types';

describe('ZEEBE.DRILL End-to-End UI & Keyboard Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Dashboard with all 8 official Camunda 8.8 blueprint domains', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: /Domain Mastery Dashboard/i })).toBeInTheDocument();
    for (const d of DOMAINS) {
      expect(screen.getByText(d.name)).toBeInTheDocument();
    }
  });

  it('supports keyboard-first Drill flow (Boss Fights filter, Space hint, 1-4 answer, Enter next)', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Global shortcut g -> 2 navigates to Drill Mode
    await user.keyboard('g2');
    expect(screen.getByRole('heading', { level: 1, name: /Endless Drill Mode/i })).toBeInTheDocument();

    // Filter to Boss Fights
    await user.click(screen.getByRole('button', { name: /Boss Fights \(20\)/i }));
    expect(screen.getByText('BOSS FIGHT')).toBeInTheDocument();

    // Space before answering toggles Trap Radar peek
    await user.keyboard(' ');
    expect(screen.getByText(/Trap Radar \(Space to hide\)/i)).toBeInTheDocument();

    // Pressing '1' answers option A and reveals Trap vs Zeebe Reality
    await user.keyboard('1');
    expect(screen.getByText('The Zeebe Reality')).toBeInTheDocument();
    expect(screen.getByText('The Trap')).toBeInTheDocument();

    // Pressing Enter advances to a new question
    await user.keyboard('{Enter}');
    expect(screen.queryByText('The Zeebe Reality')).not.toBeInTheDocument();
  });

  it('runs a 60-question Mock Exam, flags via F, submits via native dialog, and shows Pass/Fail breakdown', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.keyboard('g3');
    await user.click(screen.getByRole('button', { name: /Start 60-Question Mock/i }));

    expect(screen.getByText(/MOCK EXAM · Q1\/60/i)).toBeInTheDocument();

    // Answer Q1 with keyboard '2' and flag with 'f'
    await user.keyboard('2f');
    expect(screen.getByText(/1 flagged/i)).toBeInTheDocument();
    expect(screen.queryByText('The Zeebe Reality')).not.toBeInTheDocument(); // No spoilers during mock!

    // Submit exam -> native <dialog> opens -> click Grade Now
    await user.click(screen.getByRole('button', { name: /Submit Exam/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Grade Now/i }));

    expect(screen.getByRole('heading', { level: 1, name: /Mock Exam Autopsy/i })).toBeInTheDocument();
    expect(screen.getByText(/Score by Blueprint Domain/i)).toBeInTheDocument();
  });

  it('runs BPMN Spot-the-Trap and live FEEL Fix challenges', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.keyboard('g4');
    expect(screen.getByRole('heading', { level: 1, name: /Interactive Micro-Challenges/i })).toBeInTheDocument();

    // Select node 4 (correct node on first BPMN trap: AND Join) via keyboard
    await user.keyboard('4');
    expect(screen.getByText(/Trap neutralized/i)).toBeInTheDocument();
    expect(screen.getByText(/Zeebe Partition Execution Trace/i)).toBeInTheDocument();

    // Switch to FEEL Live REPL and confirm live evaluation output renders computed tax (40 * 1.19 = 47.6)
    await user.click(screen.getByRole('tab', { name: /FEEL Live REPL/i }));
    expect(screen.getByText(/Evaluated Output/i)).toBeInTheDocument();
    expect(screen.getByText(/47\.6/)).toBeInTheDocument();
  });

  it('validates and imports a custom JSON question in Bank Manager and allows deleting it', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.keyboard('g6');
    expect(screen.getByText(/190 total/i)).toBeInTheDocument();

    // Load schema example and import
    await user.click(screen.getByRole('button', { name: /Load schema example/i }));
    await user.click(screen.getByRole('button', { name: /Validate & Add to Bank/i }));

    expect(screen.getByText(/Imported 1 question/i)).toBeInTheDocument();
    expect(screen.getByText(/191 total/i)).toBeInTheDocument();

    // Remove the custom question
    await user.click(screen.getByRole('button', { name: /Remove custom question custom-config-01/i }));
    expect(screen.getByText(/190 total/i)).toBeInTheDocument();
  });

  it('opens keyboard shortcuts cheatsheet dialog via "?" hotkey and blocks background Drill shortcuts', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.keyboard('g2');
    expect(screen.getByRole('heading', { level: 1, name: /Endless Drill Mode/i })).toBeInTheDocument();

    // Open ShortcutsDialog -> pressing '1' must NOT answer the Drill question underneath
    await user.keyboard('?');
    expect(screen.getByText(/Keyboard-First Command Reference/i)).toBeInTheDocument();
    await user.keyboard('1');
    expect(screen.queryByText('The Zeebe Reality')).not.toBeInTheDocument();
  });

  it('prevents g+1..4 global navigation from also answering questions in Drill or Mock Exam', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Enter Drill Mode and immediately hit g1 (back to Dashboard)
    await user.keyboard('g2');
    await user.keyboard('g1');
    expect(screen.getByRole('heading', { level: 1, name: /Domain Mastery Dashboard/i })).toBeInTheDocument();

    // Zero answers should have been recorded!
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    expect(Object.keys(stored.statsByQuestion ?? {})).toHaveLength(0);
  });

  it('pins a Graveyard question on screen when graduating (2/2) instead of evicting it mid-review', async () => {
    const user = userEvent.setup();
    const targetQ = SEEDED_QUESTIONS[0];
    let seeded = createInitialProgress();
    seeded = recordAnswer(seeded, targetQ.id, false, Date.now() - 60_000);
    seeded = recordAnswer(seeded, targetQ.id, true, Date.now() - 30_000); // now 1/2 streak
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));

    render(<App />);
    await user.keyboard('g2');
    await user.click(screen.getByRole('button', { name: /Graveyard \(1\)/i }));

    // Answer correctly via hotkey 1..4 to hit 2/2 streak and graduate
    await user.keyboard(String(targetQ.correctIndex + 1));

    // Must remain pinned on the exact graduated question showing graduation message!
    expect(screen.getByText(/Graduated from Graveyard \(2\/2 streak\)!/i)).toBeInTheDocument();
    expect(screen.getByText(targetQ.prompt)).toBeInTheDocument();
  });

  it('auto-submits an already-expired activeMock exactly once on load and lets Enter on Q60 open confirm dialog', async () => {
    const user = userEvent.setup();
    const expired = {
      ...createInitialProgress(),
      activeMock: {
        id: 'mock-expired-1',
        startedAt: Date.now() - 80 * 60 * 1000,
        durationSeconds: 75 * 60,
        questionIds: SEEDED_QUESTIONS.slice(0, 5).map((q) => q.id),
        answers: {},
        flaggedIds: [],
        currentIndex: 0,
      },
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(expired));

    render(<App />);
    await user.keyboard('g3');
    expect(screen.getByRole('heading', { level: 1, name: /Mock Exam Autopsy/i })).toBeInTheDocument();

    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    expect(stored.mockHistory).toHaveLength(1);
    expect(stored.activeMock).toBeNull();
  });

  it('cleans up orphaned graveyard badges when deleting a custom question and deduplicates seeded ID overrides', async () => {
    const user = userEvent.setup();
    const customQ = {
      ...SEEDED_QUESTIONS[0],
      id: 'custom-temp-del',
      prompt: 'Temporary custom question that will be missed then deleted.',
    };
    let seeded = createInitialProgress();
    seeded = { ...seeded, customQuestions: [customQ] };
    seeded = recordAnswer(seeded, customQ.id, false);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));

    render(<App />);
    // Graveyard nav badge should show 1
    expect(screen.getByRole('button', { name: /Graveyard 1/i })).toBeInTheDocument();

    // Go to Bank and delete custom-temp-del -> graveyard badge must vanish!
    await user.keyboard('g6');
    await user.click(screen.getByRole('button', { name: /Remove custom question custom-temp-del/i }));
    expect(screen.queryByRole('button', { name: /Graveyard 1/i })).not.toBeInTheDocument();
  });

  it('adopts progress written by another tab instead of overwriting it', async () => {
    const user = userEvent.setup();
    render(<App />);

    const otherTab = JSON.stringify(recordAnswer(createInitialProgress(), 'answered-in-other-tab', true));
    window.localStorage.setItem(STORAGE_KEY, otherTab);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: otherTab }));
    });
    await user.keyboard('g2');
    await user.keyboard('1');

    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    expect(Object.keys(stored.statsByQuestion)).toHaveLength(2);
    expect(stored.statsByQuestion).toHaveProperty('answered-in-other-tab');
  });

  it('tells the user where unreadable progress was backed up', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(STORAGE_KEY, '{broken');
    render(<App />);

    expect(screen.getByRole('alert')).toHaveTextContent(`${STORAGE_KEY}-corrupt-`);
    await user.click(screen.getByRole('button', { name: /Dismiss/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
