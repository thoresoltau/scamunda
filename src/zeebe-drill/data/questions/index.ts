import type { Question, QuestionOption } from '../../types';
import { BLUEPRINT_GAP_QUESTIONS } from './blueprintGaps';
import { BOSS_FIGHT_QUESTIONS } from './bossFights';
import { BPMN_QUESTIONS } from './bpmn';
import { CONNECTORS_QUESTIONS } from './connectors';
import { DEVENV_QUESTIONS } from './devenv';
import { DMN_QUESTIONS } from './dmn';
import { EXTENSIONS_QUESTIONS } from './extensions';
import { FORMS_QUESTIONS } from './forms';
import { OPS_QUESTIONS } from './ops';

const LABELS: readonly ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministically permutes each question's 4 options using a hash of its id
 * so A/B/C/D correct answers are evenly distributed (~25% each) while staying
 * 100% stable across reloads and active Mock Exam sessions.
 */
function balanceQuestionOptions(q: Question): Question {
  let seed = hashString(q.id);
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const indexed = q.options.map((opt, origIdx) => ({ opt, origIdx }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }

  const nextCorrectIndex = indexed.findIndex((item) => item.origIdx === q.correctIndex) as
    | 0
    | 1
    | 2
    | 3;

  const relabeled = indexed.map((item, idx) => ({
    ...item.opt,
    label: LABELS[idx],
  })) as [QuestionOption, QuestionOption, QuestionOption, QuestionOption];

  return {
    ...q,
    options: relabeled,
    correctIndex: nextCorrectIndex,
  };
}

const RAW_SEEDED_QUESTIONS: Question[] = [
  ...BPMN_QUESTIONS,
  ...EXTENSIONS_QUESTIONS,
  ...OPS_QUESTIONS,
  ...DMN_QUESTIONS,
  ...CONNECTORS_QUESTIONS,
  ...FORMS_QUESTIONS,
  ...DEVENV_QUESTIONS,
  ...BLUEPRINT_GAP_QUESTIONS,
  ...BOSS_FIGHT_QUESTIONS,
];

export const SEEDED_QUESTIONS: Question[] = RAW_SEEDED_QUESTIONS.map(
  balanceQuestionOptions
);
