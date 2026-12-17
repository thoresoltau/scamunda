import { beforeEach, describe, expect, it } from 'vitest';
import { SEEDED_QUESTIONS } from '../data/questions';
import {
  STORAGE_KEY,
  computeDomainReadiness,
  computeOverallReadiness,
  createInitialProgress,
  loadProgress,
  recordAnswer,
  recordMockExamCompletion,
  sanitizeProgress,
  validateImportedQuestions,
} from '../lib/storage';
import type { MockExamResult, Question } from '../types';

describe('Spaced Repetition, Mastery Math & Storage Persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('buries missed questions in Graveyard and requires 2 consecutive correct answers to graduate', () => {
    let p = createInitialProgress();
    const t0 = 1_700_000_000_000;

    // Miss once -> enters graveyard with streak 0/2
    p = recordAnswer(p, 'bpmn-01', false, t0);
    expect(p.graveyard['bpmn-01']).toMatchObject({
      missCount: 1,
      consecutiveCorrect: 0,
      graduated: false,
    });

    // 1st right -> streak 1/2, still ungraduated
    p = recordAnswer(p, 'bpmn-01', true, t0 + 5_000);
    expect(p.graveyard['bpmn-01']).toMatchObject({
      missCount: 1,
      consecutiveCorrect: 1,
      graduated: false,
    });

    // Miss again -> resets streak to 0/2
    p = recordAnswer(p, 'bpmn-01', false, t0 + 10_000);
    expect(p.graveyard['bpmn-01']).toMatchObject({
      missCount: 2,
      consecutiveCorrect: 0,
      graduated: false,
    });

    // Two consecutive right answers -> graduates!
    p = recordAnswer(p, 'bpmn-01', true, t0 + 15_000);
    expect(p.graveyard['bpmn-01'].graduated).toBe(false);
    p = recordAnswer(p, 'bpmn-01', true, t0 + 20_000);
    expect(p.graveyard['bpmn-01']).toMatchObject({
      consecutiveCorrect: 2,
      graduated: true,
    });

    // Missing a graduated question resurrects it back into active Graveyard
    p = recordAnswer(p, 'bpmn-01', false, t0 + 25_000);
    expect(p.graveyard['bpmn-01']).toMatchObject({
      missCount: 3,
      consecutiveCorrect: 0,
      graduated: false,
    });
  });

  it('computes domain mastery linearly as accuracy * coverage (regression test for 1/40 bar bug)', () => {
    let p = createInitialProgress();
    const configQs = SEEDED_QUESTIONS.filter((q) => q.domain === 'config');
    expect(configQs.length).toBeGreaterThanOrEqual(30);

    // Answer only 1 question in `config` correctly -> mastery MUST be ~3%, NOT ~47%!
    p = recordAnswer(p, configQs[0].id, true);
    const stats = computeDomainReadiness(SEEDED_QUESTIONS, p);
    const cfg = stats.find((d) => d.domain === 'config')!;

    expect(cfg.seenQuestions).toBe(1);
    expect(cfg.accuracy).toBe(100);
    expect(cfg.masteryScore).toBe(Math.round((100 * 1) / configQs.length));
    expect(cfg.masteryScore).toBeLessThanOrEqual(5);
  });

  it('stays UNCALIBRATED until 5 unique questions are answered, then scores readiness', () => {
    let p = createInitialProgress();
    let stats = computeDomainReadiness(SEEDED_QUESTIONS, p);
    expect(computeOverallReadiness(stats, p).status).toBe('UNCALIBRATED');

    for (let i = 0; i < 6; i++) {
      p = recordAnswer(p, SEEDED_QUESTIONS[i].id, true);
    }
    stats = computeDomainReadiness(SEEDED_QUESTIONS, p);
    expect(computeOverallReadiness(stats, p).status).not.toBe('UNCALIBRATED');
  });

  it('migrates legacy custom questions with domain="bpmn" safely on loadProgress', () => {
    const legacy = {
      ...createInitialProgress(),
      customQuestions: [
        {
          ...SEEDED_QUESTIONS[0],
          id: 'legacy-q-1',
          domain: 'bpmn',
        },
      ],
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy));
    const loaded = loadProgress();
    expect(loaded.customQuestions[0].domain).toBe('config');
  });

  it('validates custom imported JSON questions and rejects malformed entries', () => {
    const bad = validateImportedQuestions({ not: 'an array' });
    expect(bad.valid).toHaveLength(0);
    expect(bad.errors.length).toBeGreaterThan(0);

    const mixed = validateImportedQuestions([
      {
        id: 'custom-ok',
        domain: 'config',
        topic: 'Test Topic',
        difficulty: 'brutal',
        prompt: 'A sufficiently long valid scenario prompt for Zeebe.',
        options: [
          { label: 'A', text: 'One', rationale: 'Because one.' },
          { label: 'B', text: 'Two', rationale: 'Because two.' },
          { label: 'C', text: 'Three', rationale: 'Because three.' },
          { label: 'D', text: 'Four', rationale: 'Because four.' },
        ],
        correctIndex: 2,
        trapSummary: { trap: 'Bad assumption', reality: 'Zeebe truth' },
      },
      {
        id: 'custom-bad-domain',
        domain: 'nonexistent',
        prompt: 'Invalid domain test prompt.',
        options: [],
        correctIndex: 0,
      },
    ]);

    expect(mixed.valid).toHaveLength(1);
    expect(mixed.valid[0].id).toBe('custom-ok');
    expect(mixed.errors).toHaveLength(1);
  });

  it('records mock exam completion, updates graveyard for missed Qs, and clears activeMock', () => {
    const qs = SEEDED_QUESTIONS.slice(0, 4);
    const map = new Map<string, Question>(qs.map((q) => [q.id, q]));
    const wrongIdx = (qs[1].correctIndex + 1) % 4;

    const result: MockExamResult = {
      id: 'mock-1',
      completedAt: Date.now(),
      score: 3,
      total: 4,
      percent: 75,
      passed: true,
      timeUsedSeconds: 120,
      domainScores: [],
      questionIds: qs.map((q) => q.id),
      answers: {
        [qs[0].id]: qs[0].correctIndex,
        [qs[1].id]: wrongIdx,
        [qs[2].id]: qs[2].correctIndex,
        [qs[3].id]: qs[3].correctIndex,
      },
      missedQuestionIds: [qs[1].id],
    };

    const next = recordMockExamCompletion(createInitialProgress(), result, map);
    expect(next.activeMock).toBeNull();
    expect(next.mockHistory).toHaveLength(1);
    expect(next.graveyard[qs[1].id]).toBeDefined();
    expect(next.graveyard[qs[1].id].graduated).toBe(false);
    expect(next.graveyard[qs[0].id]).toBeUndefined();
  });

  it('rejects corrupted progress imports and defensively sanitizes partial payloads', () => {
    expect(sanitizeProgress(null).ok).toBe(false);
    expect(sanitizeProgress({ version: 1, statsByQuestion: null }).ok).toBe(false);
    expect(sanitizeProgress({ version: 2, statsByQuestion: {} }).ok).toBe(false);

    const partial = sanitizeProgress({
      version: 1,
      statsByQuestion: {},
      graveyard: null,
      mockHistory: 'corrupt',
      streak: null,
      customQuestions: [{ invalid: true }],
    });
    expect(partial.ok).toBe(true);
    if (partial.ok) {
      expect(partial.progress.graveyard).toEqual({});
      expect(partial.progress.mockHistory).toEqual([]);
      expect(partial.progress.streak.currentDays).toBe(0);
      expect(partial.progress.customQuestions).toEqual([]);
    }
  });

  it('preserves bossFight and validates codeSnippet in validateImportedQuestions', () => {
    const res = validateImportedQuestions([
      {
        id: 'custom-boss-99',
        domain: 'config',
        topic: 'Boss Test',
        difficulty: 'brutal',
        bossFight: true,
        prompt: 'A long enough scenario prompt testing bossFight preservation.',
        codeSnippet: { language: 'invalid-lang', code: 'x = 1', label: { notAString: true } },
        options: [
          { label: 'A', text: 'One', rationale: 'Because one.' },
          { label: 'B', text: 'Two', rationale: 'Because two.' },
          { label: 'C', text: 'Three', rationale: 'Because three.' },
          { label: 'D', text: 'Four', rationale: 'Because four.' },
        ],
        correctIndex: 1,
        trapSummary: { trap: 'Trap text', reality: 'Reality text' },
      },
    ]);
    expect(res.valid).toHaveLength(1);
    expect(res.valid[0].bossFight).toBe(true);
    expect(res.valid[0].codeSnippet?.language).toBe('json');
    expect(res.valid[0].codeSnippet?.label).toBeUndefined();
  });

  it('keeps a backup of unreadable progress instead of losing it', () => {
    const broken = '{"version":1,"statsByQuestion":{"bpmn-01"';
    window.localStorage.setItem(STORAGE_KEY, broken);

    expect(loadProgress()).toEqual(createInitialProgress());
    loadProgress(); // StrictMode runs the state initializer twice

    const backups = Object.keys(window.localStorage).filter((k) => k.startsWith(`${STORAGE_KEY}-corrupt-`));
    expect(backups).toHaveLength(1);
    expect(window.localStorage.getItem(backups[0])).toBe(broken);
  });
});
