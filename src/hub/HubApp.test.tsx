import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HubApp } from './HubApp';

describe('Exam Hub Startseite', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders both trainer cards with primary links and quick jumps', () => {
    render(<HubApp />);

    expect(screen.getByRole('heading', { level: 1, name: 'Scamunda' })).toBeInTheDocument();

    const zeebeLink = screen.getByRole('link', { name: 'ZEEBE.DRILL' });
    expect(zeebeLink).toHaveAttribute('href', '/zeebe-drill/');

    const c8Link = screen.getByRole('link', { name: 'c8 trainer' });
    expect(c8Link).toHaveAttribute('href', '/c8-trainer/');
  });

  it('reads independent localStorage snapshots for both trainers', () => {
    window.localStorage.setItem(
      'camundankbar_c88_progress_v1',
      JSON.stringify({
        version: 1,
        statsByQuestion: {
          q1: { attempts: 1, correct: 1, lastAnsweredAt: Date.now(), lastCorrect: true },
          q2: { attempts: 1, correct: 0, lastAnsweredAt: Date.now(), lastCorrect: false },
        },
        graveyard: {
          q2: { questionId: 'q2', graduated: false },
        },
        mockHistory: [],
        activeMock: null,
        streak: { currentDays: 3 },
      }),
    );

    window.localStorage.setItem(
      'c8-trainer',
      JSON.stringify({
        version: 1,
        answers: {
          a1: { right: 1, wrong: 0, last: true, at: Date.now() },
        },
        graveyard: {},
        days: [],
        exams: [{ score: 45, passed: true }],
        exam: null,
        custom: [],
      }),
    );

    render(<HubApp />);

    expect(screen.getByText('2/190')).toBeInTheDocument();
    expect(screen.getByText('50 %')).toBeInTheDocument();
    expect(screen.getByText('1 im Graveyard')).toBeInTheDocument();

    expect(screen.getByText('1/211')).toBeInTheDocument();
    expect(screen.getByText('100 %')).toBeInTheDocument();
    expect(screen.getByText('1/1 Mocks best.')).toBeInTheDocument();
  });
});
