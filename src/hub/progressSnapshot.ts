export interface TrainerSnapshot {
  answeredCount: number;
  accuracyPercent: number | null;
  graveyardActive: number;
  mocksCompleted: number;
  mocksPassed: number;
  hasActiveMock: boolean;
  streakDays: number;
}

const ZEEBE_KEY = 'camundankbar_c88_progress_v1';
const C8_KEY = 'c8-trainer';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readJson(key: string): Record<string, unknown> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function readZeebeDrillSnapshot(): TrainerSnapshot {
  const data = readJson(ZEEBE_KEY);
  if (!data) {
    return {
      answeredCount: 0,
      accuracyPercent: null,
      graveyardActive: 0,
      mocksCompleted: 0,
      mocksPassed: 0,
      hasActiveMock: false,
      streakDays: 0,
    };
  }

  const stats = isRecord(data.statsByQuestion) ? Object.values(data.statsByQuestion) : [];
  let answeredCount = 0;
  let lastCorrectCount = 0;
  for (const entry of stats) {
    if (isRecord(entry) && typeof entry.attempts === 'number' && entry.attempts > 0) {
      answeredCount += 1;
      if (entry.lastCorrect === true) lastCorrectCount += 1;
    }
  }

  const graveyardEntries = isRecord(data.graveyard) ? Object.values(data.graveyard) : [];
  const graveyardActive = graveyardEntries.filter(
    (g) => isRecord(g) && g.graduated !== true,
  ).length;

  const mockHistory = Array.isArray(data.mockHistory) ? data.mockHistory : [];
  const mocksPassed = mockHistory.filter((m) => isRecord(m) && m.passed === true).length;

  const streakObj = isRecord(data.streak) ? data.streak : null;
  const streakDays =
    streakObj && typeof streakObj.currentDays === 'number' ? streakObj.currentDays : 0;

  return {
    answeredCount,
    accuracyPercent: answeredCount > 0 ? Math.round((lastCorrectCount / answeredCount) * 100) : null,
    graveyardActive,
    mocksCompleted: mockHistory.length,
    mocksPassed,
    hasActiveMock: isRecord(data.activeMock),
    streakDays,
  };
}

function computeC8Streak(days: unknown, now: number): number {
  if (!Array.isArray(days) || days.length === 0) return 0;
  const validDays = new Set(days.filter((d): d is string => typeof d === 'string'));
  const toLocalDay = (ts: number) => new Date(ts).toLocaleDateString('sv-SE');
  const DAY = 86_400_000;
  let cursor = validDays.has(toLocalDay(now)) ? now : now - DAY;
  let count = 0;
  while (validDays.has(toLocalDay(cursor))) {
    count += 1;
    cursor -= DAY;
  }
  return count;
}

export function readC8TrainerSnapshot(now = Date.now()): TrainerSnapshot {
  const data = readJson(C8_KEY);
  if (!data) {
    return {
      answeredCount: 0,
      accuracyPercent: null,
      graveyardActive: 0,
      mocksCompleted: 0,
      mocksPassed: 0,
      hasActiveMock: false,
      streakDays: 0,
    };
  }

  const answers = isRecord(data.answers) ? Object.values(data.answers) : [];
  let answeredCount = 0;
  let lastCorrectCount = 0;
  for (const entry of answers) {
    if (isRecord(entry) && typeof entry.last === 'boolean') {
      answeredCount += 1;
      if (entry.last) lastCorrectCount += 1;
    }
  }

  const graveyardEntries = isRecord(data.graveyard) ? Object.values(data.graveyard) : [];
  const graveyardActive = graveyardEntries.filter(
    (g) => isRecord(g) && typeof g.due === 'number' && g.due <= now,
  ).length;

  const exams = Array.isArray(data.exams) ? data.exams : [];
  const mocksPassed = exams.filter((m) => isRecord(m) && m.passed === true).length;

  return {
    answeredCount,
    accuracyPercent: answeredCount > 0 ? Math.round((lastCorrectCount / answeredCount) * 100) : null,
    graveyardActive,
    mocksCompleted: exams.length,
    mocksPassed,
    hasActiveMock: isRecord(data.exam),
    streakDays: computeC8Streak(data.days, now),
  };
}
