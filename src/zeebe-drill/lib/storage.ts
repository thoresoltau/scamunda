import {
  DOMAINS,
  type DomainId,
  type GraveyardEntry,
  type MockExamResult,
  type Question,
  type UserProgress,
} from '../types';

export const STORAGE_KEY = 'camundankbar_c88_progress_v1';

export function createInitialProgress(): UserProgress {
  return {
    version: 1,
    statsByQuestion: {},
    graveyard: {},
    mockHistory: [],
    activeMock: null,
    completedChallenges: {
      bpmn: [],
      feel: [],
    },
    streak: {
      currentDays: 0,
      bestDays: 0,
      lastActiveDate: null,
      sessionCorrectStreak: 0,
      bestSessionStreak: 0,
    },
    customQuestions: [],
  };
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Defensively validates and sanitizes an untrusted progress object (from localStorage or JSON import)
 * so partial/corrupted files or legacy 'bpmn' domain IDs can never crash the app.
 */
export function sanitizeProgress(
  raw: unknown
): { ok: true; progress: UserProgress } | { ok: false; error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Invalid progress file: expected a JSON object.' };
  }
  if (raw.version !== 1) {
    return { ok: false, error: 'Invalid progress file format (expected version: 1).' };
  }
  if (!isPlainObject(raw.statsByQuestion)) {
    return { ok: false, error: 'Invalid progress file: statsByQuestion must be an object.' };
  }

  const base = createInitialProgress();

  // Sanitize statsByQuestion
  const statsByQuestion: UserProgress['statsByQuestion'] = {};
  for (const [k, v] of Object.entries(raw.statsByQuestion)) {
    if (!isPlainObject(v)) continue;
    const attempts = typeof v.attempts === 'number' && Number.isFinite(v.attempts) ? Math.max(0, v.attempts) : 0;
    const correct = typeof v.correct === 'number' && Number.isFinite(v.correct) ? Math.max(0, Math.min(attempts, v.correct)) : 0;
    statsByQuestion[k] = {
      attempts,
      correct,
      lastAnsweredAt: typeof v.lastAnsweredAt === 'number' ? v.lastAnsweredAt : 0,
      lastCorrect: Boolean(v.lastCorrect),
    };
  }

  // Sanitize graveyard
  const graveyard: UserProgress['graveyard'] = {};
  if (isPlainObject(raw.graveyard)) {
    for (const [k, v] of Object.entries(raw.graveyard)) {
      if (!isPlainObject(v)) continue;
      graveyard[k] = {
        questionId: typeof v.questionId === 'string' && v.questionId ? v.questionId : k,
        missCount: typeof v.missCount === 'number' && Number.isFinite(v.missCount) ? Math.max(1, v.missCount) : 1,
        consecutiveCorrect:
          typeof v.consecutiveCorrect === 'number' && Number.isFinite(v.consecutiveCorrect)
            ? Math.max(0, v.consecutiveCorrect)
            : 0,
        addedAt: typeof v.addedAt === 'number' ? v.addedAt : 0,
        lastMissedAt: typeof v.lastMissedAt === 'number' ? v.lastMissedAt : 0,
        nextReviewAt: typeof v.nextReviewAt === 'number' ? v.nextReviewAt : 0,
        graduated: Boolean(v.graduated),
      };
    }
  }

  // Sanitize mockHistory
  const mockHistory: MockExamResult[] = Array.isArray(raw.mockHistory)
    ? raw.mockHistory.filter(
        (m): m is MockExamResult =>
          isPlainObject(m) &&
          typeof m.id === 'string' &&
          typeof m.completedAt === 'number' &&
          Array.isArray(m.questionIds) &&
          isPlainObject(m.answers)
      )
    : [];

  // Sanitize activeMock
  let activeMock: UserProgress['activeMock'] = null;
  if (
    isPlainObject(raw.activeMock) &&
    typeof raw.activeMock.id === 'string' &&
    typeof raw.activeMock.startedAt === 'number' &&
    typeof raw.activeMock.durationSeconds === 'number' &&
    Array.isArray(raw.activeMock.questionIds) &&
    raw.activeMock.questionIds.length > 0 &&
    isPlainObject(raw.activeMock.answers)
  ) {
    const qIds = raw.activeMock.questionIds.filter((x): x is string => typeof x === 'string');
    if (qIds.length > 0) {
      const answers: Record<string, number> = {};
      for (const [ak, av] of Object.entries(raw.activeMock.answers)) {
        if (typeof av === 'number' && [0, 1, 2, 3].includes(av)) {
          answers[ak] = av;
        }
      }
      const flaggedIds = Array.isArray(raw.activeMock.flaggedIds)
        ? raw.activeMock.flaggedIds.filter((x): x is string => typeof x === 'string')
        : [];
      const rawIdx = typeof raw.activeMock.currentIndex === 'number' ? raw.activeMock.currentIndex : 0;
      activeMock = {
        id: raw.activeMock.id,
        startedAt: raw.activeMock.startedAt,
        durationSeconds: Math.max(60, raw.activeMock.durationSeconds),
        questionIds: qIds,
        answers,
        flaggedIds,
        currentIndex: Math.max(0, Math.min(qIds.length - 1, rawIdx)),
      };
    }
  }

  // Sanitize completedChallenges
  const rawCh = isPlainObject(raw.completedChallenges) ? raw.completedChallenges : {};
  const completedChallenges = {
    bpmn: Array.isArray(rawCh.bpmn)
      ? rawCh.bpmn.filter((x): x is string => typeof x === 'string')
      : [],
    feel: Array.isArray(rawCh.feel)
      ? rawCh.feel.filter((x): x is string => typeof x === 'string')
      : [],
  };

  // Sanitize streak
  const rawSt = isPlainObject(raw.streak) ? raw.streak : {};
  const streak: UserProgress['streak'] = {
    currentDays: typeof rawSt.currentDays === 'number' ? Math.max(0, rawSt.currentDays) : base.streak.currentDays,
    bestDays: typeof rawSt.bestDays === 'number' ? Math.max(0, rawSt.bestDays) : base.streak.bestDays,
    lastActiveDate: typeof rawSt.lastActiveDate === 'string' ? rawSt.lastActiveDate : null,
    sessionCorrectStreak:
      typeof rawSt.sessionCorrectStreak === 'number' ? Math.max(0, rawSt.sessionCorrectStreak) : 0,
    bestSessionStreak:
      typeof rawSt.bestSessionStreak === 'number' ? Math.max(0, rawSt.bestSessionStreak) : 0,
  };

  // Migrate legacy domain: 'bpmn' and run full question validation
  const validDomainIds = new Set<string>(DOMAINS.map((d) => d.id));
  const rawCustom = Array.isArray(raw.customQuestions)
    ? raw.customQuestions.map((item) => {
        if (!isPlainObject(item)) return item;
        const dom = String(item.domain ?? '');
        if (validDomainIds.has(dom)) return item;
        if (dom === 'bpmn') return { ...item, domain: 'config' };
        return item;
      })
    : [];
  const { valid: customQuestions } = validateImportedQuestions(rawCustom);

  return {
    ok: true,
    progress: {
      version: 1,
      statsByQuestion,
      graveyard,
      mockHistory,
      activeMock,
      completedChallenges,
      streak,
      customQuestions,
    },
  };
}

let corruptBackupKey: string | null = null;

/** Key of the backup made when stored progress was unreadable, or null. */
export const getCorruptBackupKey = (): string | null => corruptBackupKey;

/** Moves unreadable progress aside, the next save would overwrite it. */
function backUpCorruptProgress(raw: string): void {
  const key = `${STORAGE_KEY}-corrupt-${Date.now()}`;
  window.localStorage.setItem(key, raw);
  window.localStorage.removeItem(STORAGE_KEY);
  corruptBackupKey = key;
}

function parseStoredProgress(raw: string): UserProgress | null {
  try {
    const sanitized = sanitizeProgress(JSON.parse(raw));
    return sanitized.ok ? sanitized.progress : null;
  } catch {
    return null;
  }
}

export function loadProgress(): UserProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const stored = parseStoredProgress(raw);
    if (stored) return stored;
    backUpCorruptProgress(raw);
    return createInitialProgress();
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function touchDailyStreak(progress: UserProgress, isCorrect?: boolean): UserProgress['streak'] {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  let { currentDays, bestDays, lastActiveDate, sessionCorrectStreak, bestSessionStreak } =
    progress.streak;

  if (lastActiveDate !== today) {
    if (lastActiveDate === yesterday) {
      currentDays += 1;
    } else {
      currentDays = 1;
    }
    lastActiveDate = today;
    bestDays = Math.max(bestDays, currentDays);
  }

  if (isCorrect === true) {
    sessionCorrectStreak += 1;
    bestSessionStreak = Math.max(bestSessionStreak, sessionCorrectStreak);
  } else if (isCorrect === false) {
    sessionCorrectStreak = 0;
  }

  return {
    currentDays,
    bestDays,
    lastActiveDate,
    sessionCorrectStreak,
    bestSessionStreak,
  };
}

/**
 * Records an answer in Drill or Graveyard mode and updates spaced repetition state.
 * Wrong answer -> lands in Graveyard (consecutiveCorrect = 0, graduated = false).
 * Right answer on Graveyard item -> consecutiveCorrect += 1; graduates at >= 2 in a row.
 */
export function recordAnswer(
  progress: UserProgress,
  questionId: string,
  isCorrect: boolean,
  now = Date.now()
): UserProgress {
  const prevStat = progress.statsByQuestion[questionId];
  const nextStat = {
    attempts: (prevStat?.attempts ?? 0) + 1,
    correct: (prevStat?.correct ?? 0) + (isCorrect ? 1 : 0),
    lastAnsweredAt: now,
    lastCorrect: isCorrect,
  };

  const nextGraveyard = { ...progress.graveyard };
  const existing = nextGraveyard[questionId];

  if (!isCorrect) {
    const entry: GraveyardEntry = {
      questionId,
      missCount: (existing?.missCount ?? 0) + 1,
      consecutiveCorrect: 0,
      addedAt: existing?.addedAt ?? now,
      lastMissedAt: now,
      nextReviewAt: now + 2 * 60 * 1000, // Due again shortly
      graduated: false,
    };
    nextGraveyard[questionId] = entry;
  } else if (existing && !existing.graduated) {
    const nextConsecutive = existing.consecutiveCorrect + 1;
    const graduated = nextConsecutive >= 2;
    nextGraveyard[questionId] = {
      ...existing,
      consecutiveCorrect: nextConsecutive,
      graduated,
      nextReviewAt: graduated ? now + 7 * 24 * 60 * 60 * 1000 : now + 10 * 60 * 1000,
    };
  }

  return {
    ...progress,
    statsByQuestion: {
      ...progress.statsByQuestion,
      [questionId]: nextStat,
    },
    graveyard: nextGraveyard,
    streak: touchDailyStreak(progress, isCorrect),
  };
}

export function recordMockExamCompletion(
  progress: UserProgress,
  result: MockExamResult,
  questionsById: Map<string, Question>
): UserProgress {
  let next: UserProgress = { ...progress, activeMock: null };
  const now = result.completedAt;

  for (const qId of result.questionIds) {
    const q = questionsById.get(qId);
    if (!q) continue;
    const chosen = result.answers[qId];
    const isCorrect = chosen === q.correctIndex;
    next = recordAnswer(next, qId, isCorrect, now);
  }

  return {
    ...next,
    mockHistory: [result, ...next.mockHistory].slice(0, 30),
  };
}

export interface DomainReadiness {
  domain: DomainId;
  totalQuestions: number;
  seenQuestions: number;
  attempts: number;
  correct: number;
  accuracy: number | null; // 0-100 or null if unseen
  coveragePercent: number; // 0-100 (seenQuestions / totalQuestions)
  activeGraveyardCount: number;
  masteryScore: number; // 0-100 (accuracy * coverage, no artificial floor)
}

export function computeDomainReadiness(
  allQuestions: Question[],
  progress: UserProgress
): DomainReadiness[] {
  return DOMAINS.map((domainMeta) => {
    const domainQs = allQuestions.filter((q) => q.domain === domainMeta.id);
    let seenQuestions = 0;
    let attempts = 0;
    let correct = 0;
    let activeGraveyardCount = 0;

    for (const q of domainQs) {
      const stat = progress.statsByQuestion[q.id];
      if (stat && stat.attempts > 0) {
        seenQuestions += 1;
        attempts += stat.attempts;
        correct += stat.correct;
      }
      const g = progress.graveyard[q.id];
      if (g && !g.graduated) {
        activeGraveyardCount += 1;
      }
    }

    const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : null;
    const coverage = domainQs.length > 0 ? seenQuestions / domainQs.length : 0;
    const coveragePercent = Math.round(coverage * 100);
    // True mastery = accuracy scaled linearly by how much of the domain you've actually seen
    const masteryScore =
      accuracy === null ? 0 : Math.round(accuracy * coverage);

    return {
      domain: domainMeta.id,
      totalQuestions: domainQs.length,
      seenQuestions,
      attempts,
      correct,
      accuracy,
      coveragePercent,
      activeGraveyardCount,
      masteryScore,
    };
  });
}

export interface ExamReadinessSummary {
  weightedScore: number; // 0-100
  status: 'UNCALIBRATED' | 'NOT READY' | 'BORDERLINE' | 'EXAM READY' | 'ZEEBE WHISPERER';
  verdict: string;
  weakestDomains: DomainId[];
}

export function computeOverallReadiness(
  domainStats: DomainReadiness[],
  progress: UserProgress
): ExamReadinessSummary {
  const totalSeen = domainStats.reduce((sum, d) => sum + d.seenQuestions, 0);
  if (totalSeen < 5) {
    return {
      weightedScore: 0,
      status: 'UNCALIBRATED',
      verdict: 'Answer at least 5 questions before we pretend to measure readiness.',
      weakestDomains: DOMAINS.slice(0, 2).map((d) => d.id),
    };
  }

  let weighted = 0;
  for (const ds of domainStats) {
    const meta = DOMAINS.find((d) => d.id === ds.domain)!;
    weighted += (ds.masteryScore * meta.weight) / 100;
  }

  // Factor in recent mock pass/fail lightly if available
  const latestMock = progress.mockHistory[0];
  if (latestMock) {
    weighted = weighted * 0.75 + latestMock.percent * 0.25;
  }

  const weightedScore = Math.round(weighted);
  const sortedWeak = [...domainStats]
    .sort((a, b) => a.masteryScore - b.masteryScore)
    .slice(0, 2)
    .map((d) => d.domain);

  if (weightedScore >= 85) {
    return {
      weightedScore,
      status: 'ZEEBE WHISPERER',
      verdict: 'You can spot a token deadlock from two partitions away. Book the exam.',
      weakestDomains: sortedWeak,
    };
  }
  if (weightedScore >= 70) {
    return {
      weightedScore,
      status: 'EXAM READY',
      verdict: 'Clearing the 65% bar with margin. Clear your Graveyard before exam day.',
      weakestDomains: sortedWeak,
    };
  }
  if (weightedScore >= 52) {
    return {
      weightedScore,
      status: 'BORDERLINE',
      verdict: 'Coin-flip territory. One ugly FEEL or Message TTL cluster will sink you.',
      weakestDomains: sortedWeak,
    };
  }
  return {
    weightedScore,
    status: 'NOT READY',
    verdict: 'Zeebe will eat your tokens alive. Hammer Weakest Areas and stop guessing.',
    weakestDomains: sortedWeak,
  };
}

export function validateImportedQuestions(raw: unknown): {
  valid: Question[];
  errors: string[];
} {
  if (!Array.isArray(raw)) {
    return { valid: [], errors: ['Root JSON must be an array of question objects.'] };
  }

  const validDomains = new Set<string>(DOMAINS.map((d) => d.id));
  const validDiffs = new Set(['hard', 'brutal', 'trap']);
  const valid: Question[] = [];
  const errors: string[] = [];

  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`Item #${idx + 1}: not an object.`);
      return;
    }
    const q = item as Record<string, unknown>;
    if (typeof q.id !== 'string' || !q.id.trim()) {
      errors.push(`Item #${idx + 1}: missing string 'id'.`);
      return;
    }
    if (typeof q.domain !== 'string' || !validDomains.has(q.domain)) {
      errors.push(`Item #${idx + 1} (${q.id}): invalid 'domain'. Must be one of: ${[...validDomains].join(', ')}.`);
      return;
    }
    if (typeof q.prompt !== 'string' || q.prompt.trim().length < 10) {
      errors.push(`Item #${idx + 1} (${q.id}): 'prompt' must be a non-empty string.`);
      return;
    }
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      errors.push(`Item #${idx + 1} (${q.id}): 'options' must have exactly 4 entries.`);
      return;
    }
    const labels: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
    const parsedOptions = q.options.map((opt, i) => {
      const o = opt as Record<string, unknown>;
      return {
        label: labels[i],
        text: typeof o?.text === 'string' ? o.text : '',
        rationale: typeof o?.rationale === 'string' ? o.rationale : 'No rationale provided.',
      };
    });
    if (parsedOptions.some((o) => !o.text.trim())) {
      errors.push(`Item #${idx + 1} (${q.id}): every option needs non-empty 'text'.`);
      return;
    }
    if (
      typeof q.correctIndex !== 'number' ||
      ![0, 1, 2, 3].includes(q.correctIndex)
    ) {
      errors.push(`Item #${idx + 1} (${q.id}): 'correctIndex' must be 0, 1, 2, or 3.`);
      return;
    }

    const validSnippetLangs = new Set(['xml', 'json', 'feel', 'java', 'yaml', 'http']);
    let parsedSnippet: Question['codeSnippet'] = undefined;
    if (isPlainObject(q.codeSnippet) && typeof q.codeSnippet.code === 'string' && q.codeSnippet.code.trim()) {
      const lang =
        typeof q.codeSnippet.language === 'string' && validSnippetLangs.has(q.codeSnippet.language)
          ? (q.codeSnippet.language as NonNullable<Question['codeSnippet']>['language'])
          : 'json';
      parsedSnippet = {
        language: lang,
        code: q.codeSnippet.code,
        label: typeof q.codeSnippet.label === 'string' ? q.codeSnippet.label : undefined,
      };
    }

    const trap = isPlainObject(q.trapSummary) ? q.trapSummary : {};
    valid.push({
      id: q.id.trim(),
      domain: q.domain as DomainId,
      topic: typeof q.topic === 'string' && q.topic.trim() ? q.topic.trim() : 'Custom',
      difficulty:
        typeof q.difficulty === 'string' && validDiffs.has(q.difficulty)
          ? (q.difficulty as Question['difficulty'])
          : 'hard',
      c7Trap: Boolean(q.c7Trap),
      bossFight: Boolean(q.bossFight),
      prompt: q.prompt.trim(),
      codeSnippet: parsedSnippet,
      options: parsedOptions as Question['options'],
      correctIndex: q.correctIndex as 0 | 1 | 2 | 3,
      trapSummary: {
        trap:
          typeof trap.trap === 'string' && trap.trap.trim()
            ? trap.trap.trim()
            : 'Common exam misconception.',
        reality:
          typeof trap.reality === 'string' && trap.reality.trim()
            ? trap.reality.trim()
            : parsedOptions[q.correctIndex].rationale,
      },
    });
  });

  return { valid, errors };
}

export function buildWeightedMockExam(allQuestions: Question[]): Question[] {
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const selected: Question[] = [];
  const usedIds = new Set<string>();

  for (const domain of DOMAINS) {
    const pool = shuffle(allQuestions.filter((q) => q.domain === domain.id));
    const take = pool.slice(0, domain.mockCount);
    for (const q of take) {
      selected.push(q);
      usedIds.add(q.id);
    }
  }

  // Top up to 60 if any domain had fewer than mockCount
  if (selected.length < 60) {
    const leftovers = shuffle(allQuestions.filter((q) => !usedIds.has(q.id)));
    for (const q of leftovers) {
      if (selected.length >= 60) break;
      selected.push(q);
    }
  }

  return shuffle(selected);
}
