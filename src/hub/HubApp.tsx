import { useEffect, useState } from 'react';
import { C8_TRAINER_HREF, IS_OFFLINE_BUNDLE, ZEEBE_DRILL_HREF } from '../shared/routes';
import {
  readC8TrainerSnapshot,
  readZeebeDrillSnapshot,
  type TrainerSnapshot,
} from './progressSnapshot';

const ZEEBE_URL = ZEEBE_DRILL_HREF;
const C8_URL = C8_TRAINER_HREF;

interface TrainerCardConfig {
  id: 'zeebe' | 'c8';
  hotkey: '1' | '2';
  tone: 'cyan' | 'amber';
  mark: string;
  title: string;
  tagline: string;
  href: string;
  totalQuestions: number;
  description: string;
  features: string[];
  quickLinks: { label: string; href: string }[];
  snapshot: TrainerSnapshot;
}

function formatProgress(snapshot: TrainerSnapshot, totalQuestions: number) {
  const answered = `${snapshot.answeredCount}/${totalQuestions}`;
  const accuracy =
    snapshot.accuracyPercent !== null ? `${snapshot.accuracyPercent} %` : 'Noch neu';
  const status = snapshot.hasActiveMock
    ? 'Mock aktiv'
    : snapshot.graveyardActive > 0
      ? `${snapshot.graveyardActive} im Graveyard`
      : snapshot.mocksCompleted > 0
        ? `${snapshot.mocksPassed}/${snapshot.mocksCompleted} Mocks best.`
        : snapshot.streakDays > 0
          ? `${snapshot.streakDays}d Streak`
          : 'Bereit';
  return { answered, accuracy, status };
}

export function HubApp() {
  const [zeebeSnapshot, setZeebeSnapshot] = useState<TrainerSnapshot>(() =>
    readZeebeDrillSnapshot(),
  );
  const [c8Snapshot, setC8Snapshot] = useState<TrainerSnapshot>(() => readC8TrainerSnapshot());

  // Refresh snapshots if user returns via back-forward cache or storage changes in another tab
  useEffect(() => {
    const refresh = () => {
      setZeebeSnapshot(readZeebeDrillSnapshot());
      setC8Snapshot(readC8TrainerSnapshot());
    };
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  // Keyboard shortcuts: 1 -> ZEEBE.DRILL, 2 -> c8 trainer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
      const target = event.target as HTMLElement | null;
      if (target && target.matches('input, textarea, select, [contenteditable]')) return;
      if (event.key === '1') {
        event.preventDefault();
        window.location.assign(ZEEBE_URL);
      } else if (event.key === '2') {
        event.preventDefault();
        window.location.assign(C8_URL);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const trainers: TrainerCardConfig[] = [
    {
      id: 'zeebe',
      hotkey: '1',
      tone: 'cyan',
      mark: 'Z8',
      title: 'ZEEBE.DRILL',
      tagline: 'Nordic Petrol · 190 Fragen · 6 BPMN-Traps · 12 FEEL-Labs',
      href: ZEEBE_URL,
      totalQuestions: 190,
      description:
        'Visuelles Cert-Lab mit 8 offiziellen Camunda-8.8-Domänen, Boss-Fights, Trap-Radar und interaktivem Live-FEEL-REPL.',
      features: [
        '190 Fragen inkl. 20 Boss-Fights & Blueprint-Gaps',
        '6 visuelle BPMN-Traps mit Zeebe-Execution-Trace',
        '12 FEEL-Challenges (Predict & Live-Fix-REPL)',
        '60-Fragen-Mock-Exam, Graveyard & JSON-Bank-Manager',
      ],
      quickLinks: [
        { label: 'Drill', href: `${ZEEBE_URL}?view=drill` },
        { label: 'Mock Exam', href: `${ZEEBE_URL}?view=mock` },
        { label: 'BPMN & FEEL', href: `${ZEEBE_URL}?view=challenges` },
      ],
      snapshot: zeebeSnapshot,
    },
    {
      id: 'c8',
      hotkey: '2',
      tone: 'amber',
      mark: 'C8',
      title: 'c8 trainer',
      tagline: 'Warm Carbon · 211 Fragen · 19 Traps · 7 FEEL-Fixes + Sandbox',
      href: C8_URL,
      totalQuestions: 211,
      description:
        'Kompakter, tastatur-fokussierter Prüfungstrainer mit Schema-validierter Fragenbank, klickbaren Diagramm-/Code-Traps und SRS-Graveyard.',
      features: [
        '211 Fragen nach offiziellem 8.8-Blueprint gewichtet',
        '19 Spot-the-Trap-Aufgaben (klickbare Knoten & Codezeilen)',
        '7 FEEL-Fix-Übungen + freie FEEL-Sandbox',
        'SRS-Graveyard (24h-Fälligkeit) & JSON-Schema-Import',
      ],
      quickLinks: [
        { label: 'Drill', href: `${C8_URL}#/drill` },
        { label: 'Mock exam', href: `${C8_URL}#/exam` },
        { label: 'Challenges', href: `${C8_URL}#/challenges` },
      ],
      snapshot: c8Snapshot,
    },
  ];

  return (
    <div className="hub-shell">
      <a href="#trainer-selection" className="skip-link visually-hidden">
        Direkt zur Trainer-Auswahl
      </a>

      <header className="hub-hero">
        <div className="hub-eyebrow">
          <span className="hub-dots" aria-hidden="true">
            <span className="dot-cyan" />
            <span className="dot-amber" />
          </span>
          Camunda 8.8 Exam Hub
        </div>
        <h1>Scamunda</h1>
        <p className="hub-lead">
          Wähle deinen Prüfungstrainer: zwei eigenständige Lerntools für den{' '}
          <strong>Camunda Certified Professional – Developer (8.8)</strong> unter einem Dach.
          Beide speichern deinen Lernstand getrennt im Browser.
        </p>
        <ul className="exam-pills" aria-label="Prüfungseckdaten">
          <li>60 Fragen</li>
          <li>75 Minuten</li>
          <li>65 % Bestehgrenze (39/60)</li>
          <li>401 Fragen gesamt</li>
        </ul>
      </header>

      <main id="trainer-selection" className="trainer-grid" aria-label="Verfügbare Lerntools">
        {trainers.map((trainer) => {
          const stats = formatProgress(trainer.snapshot, trainer.totalQuestions);
          return (
            <article key={trainer.id} className={`trainer-card trainer-card--${trainer.tone}`}>
              <header className="card-header">
                <div className="card-identity">
                  <div className="card-mark" aria-hidden="true">
                    {trainer.mark}
                  </div>
                  <div>
                    <h2>
                      <a className="card-link" href={trainer.href}>
                        {trainer.title}
                      </a>
                    </h2>
                    <p className="card-tagline">{trainer.tagline}</p>
                  </div>
                </div>
                <span className="card-hotkey" aria-hidden="true">
                  Taste <kbd>{trainer.hotkey}</kbd>
                </span>
              </header>

              <div className="card-body">
                <p className="card-desc">{trainer.description}</p>
                <ul className="card-features">
                  {trainer.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </div>

              <dl className="progress-strip" aria-label={`Lernstand ${trainer.title}`}>
                <div>
                  <dt>Gesehen</dt>
                  <dd>{stats.answered}</dd>
                </div>
                <div>
                  <dt>Trefferquote</dt>
                  <dd>{stats.accuracy}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd className={trainer.snapshot.hasActiveMock ? 'live-pill' : undefined}>
                    {stats.status}
                  </dd>
                </div>
              </dl>

              <footer className="card-footer">
                <div className="quick-links" aria-label={`Direkteinstieg ${trainer.title}`}>
                  {trainer.quickLinks.map((link) => (
                    <a key={link.label} className="quick-link" href={link.href}>
                      {link.label}
                    </a>
                  ))}
                </div>
                <span className="cta-pill" aria-hidden="true">
                  Starten →
                </span>
              </footer>
            </article>
          );
        })}
      </main>

      <footer className="hub-footer">
        <span>
          Tastatur-Schnellstart: <kbd>1</kbd> ZEEBE.DRILL · <kbd>2</kbd> c8 trainer
        </span>
        <span>
          {IS_OFFLINE_BUNDLE ? (
            <>
              Offline-Bundle · lokaler Browser-Speicher (
              <code>camundankbar_c88_progress_v1</code> &amp; <code>c8-trainer</code>)
            </>
          ) : (
            <>
              Lokale Speicherung auf Port <code>8808</code> · getrennte Keys (
              <code>camundankbar_c88_progress_v1</code> &amp; <code>c8-trainer</code>)
            </>
          )}
        </span>
        <a className="maker" href="https://radixsort.de">
          <span className="maker-bars" aria-hidden="true">
            <i /><i /><i /><i /><i />
          </span>
          <span>
            Gebaut von <strong>radixsort.de</strong>
          </span>
        </a>
      </footer>
    </div>
  );
}
