export type DomainId =
  | 'modeling'
  | 'config'
  | 'dmn'
  | 'forms'
  | 'connectors'
  | 'extensions'
  | 'ops'
  | 'devenv';

export interface DomainMeta {
  id: DomainId;
  shortName: string;
  name: string;
  weight: number; // Official Camunda 8.8 Blueprint % (effective Apr 1, 2026), sums to 100
  mockCount: number; // Questions per 60-Q mock exam, sums to 60
  accent: string;
  description: string;
}

export const DOMAINS: DomainMeta[] = [
  {
    id: 'extensions',
    shortName: 'Extensions & APIs',
    name: 'Developing Extensions & Integrations',
    weight: 25,
    mockCount: 15,
    accent: '#a78bfa',
    description:
      'FEEL (temporals, lists, contexts, control flow), Zeebe & C8 architecture, Job Workers (Java/Spring/TS/C#), Custom Connector SDK, RPA workers, Orchestration Cluster/Admin/Optimize/Web Modeler/gRPC APIs.',
  },
  {
    id: 'config',
    shortName: 'Config Processes',
    name: 'Configuring Processes',
    weight: 22,
    mockCount: 13,
    accent: '#67EBFC',
    description:
      'Zeebe execution config (tasks, gateways, timers, messages, listeners, variable scope, multi-instance), Document Handling & IDP, Element Templates & OpenAPI, AI Ad-Hoc Subprocesses & AI Agent Connectors.',
  },
  {
    id: 'modeling',
    shortName: 'BPMN Modeling',
    name: 'Modeling',
    weight: 15,
    mockCount: 9,
    accent: '#7BC0C9',
    description:
      'BPMN 2.0 pools & lanes, task types, gateways (XOR/AND/OR/Event-Based), events (Error/Escalation/Message/Signal/Timer/Terminate/Compensation), subprocesses, call activities, markers, artifacts, agentic modeling.',
  },
  {
    id: 'ops',
    shortName: 'Dev Process & Ops',
    name: 'Managing the Development Process',
    weight: 15,
    mockCount: 9,
    accent: '#34d399',
    description:
      'Web Modeler projects & modes (Design/Implement/Play), Desktop Modeler & client credentials, Camunda Process Test (CPT), Operate dashboard/filtering/incidents/modification/migration.',
  },
  {
    id: 'dmn',
    shortName: 'DMN & Rules',
    name: 'Configuring Decisions & Business Rules',
    weight: 11,
    mockCount: 6,
    accent: '#fbbf24',
    description:
      'DRDs (top-down decomposition, input data, knowledge sources), Decision Tables, Literal Expressions, Single & Multiple Hit policies (UNIQUE/FIRST/ANY/COLLECT/RULE ORDER), FEEL unary tests.',
  },
  {
    id: 'connectors',
    shortName: 'Connectors',
    name: 'Configuring Connectors',
    weight: 6,
    mockCount: 4,
    accent: '#f472b6',
    description:
      'OOTB Inbound & Outbound Connectors, Webhook URLs in Web Modeler, Connector Secrets ({{secrets.NAME}}) in SaaS vs. Self-Managed, reusable Credentials, error & result expressions.',
  },
  {
    id: 'forms',
    shortName: 'Forms & Tasks',
    name: 'Configuring Forms',
    weight: 5,
    mockCount: 3,
    accent: '#fb923c',
    description:
      'Camunda Forms data binding, Table vs. Dynamic List, dynamic options, FEEL templating & expression components, AI-assisted Form Builder, Zeebe User Tasks & Task Listeners, Tasklist lifecycle.',
  },
  {
    id: 'devenv',
    shortName: 'Local Dev Env',
    name: 'Setting up a Development Environment',
    weight: 1,
    mockCount: 1,
    accent: '#9CB5B8',
    description:
      'Local development setup using Camunda 8 Run (c8run, OpenJDK 21–23) or Docker Compose vs. SaaS and production Kubernetes/Helm boundaries.',
  },
];

export const DOMAIN_MAP: Record<DomainId, DomainMeta> = Object.fromEntries(
  DOMAINS.map((d) => [d.id, d])
) as Record<DomainId, DomainMeta>;

export interface QuestionOption {
  label: 'A' | 'B' | 'C' | 'D';
  text: string;
  rationale: string;
}

export interface CodeSnippet {
  language: 'xml' | 'json' | 'feel' | 'java' | 'yaml' | 'http';
  code: string;
  label?: string;
}

export interface Question {
  id: string;
  domain: DomainId;
  topic: string;
  difficulty: 'hard' | 'brutal' | 'trap';
  c7Trap?: boolean;
  bossFight?: boolean;
  prompt: string;
  codeSnippet?: CodeSnippet;
  options: [QuestionOption, QuestionOption, QuestionOption, QuestionOption];
  correctIndex: 0 | 1 | 2 | 3;
  trapSummary: {
    trap: string;
    reality: string;
  };
}

export interface QuestionStat {
  attempts: number;
  correct: number;
  lastAnsweredAt: number;
  lastCorrect: boolean;
}

export interface GraveyardEntry {
  questionId: string;
  missCount: number;
  consecutiveCorrect: number; // Needs 2 in a row to graduate
  addedAt: number;
  lastMissedAt: number;
  nextReviewAt: number;
  graduated: boolean;
}

export interface DomainScoreSummary {
  domain: DomainId;
  correct: number;
  total: number;
  percent: number;
}

export interface MockExamResult {
  id: string;
  completedAt: number;
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  timeUsedSeconds: number;
  domainScores: DomainScoreSummary[];
  questionIds: string[];
  answers: Record<string, number>;
  missedQuestionIds: string[];
}

export interface ActiveMockSession {
  id: string;
  startedAt: number;
  durationSeconds: number;
  questionIds: string[];
  answers: Record<string, number>;
  flaggedIds: string[];
  currentIndex: number;
}

export interface UserProgress {
  version: 1;
  statsByQuestion: Record<string, QuestionStat>;
  graveyard: Record<string, GraveyardEntry>;
  mockHistory: MockExamResult[];
  activeMock: ActiveMockSession | null;
  completedChallenges: {
    bpmn: string[];
    feel: string[];
  };
  streak: {
    currentDays: number;
    bestDays: number;
    lastActiveDate: string | null;
    sessionCorrectStreak: number;
    bestSessionStreak: number;
  };
  customQuestions: Question[];
}

export type AppView =
  | 'dashboard'
  | 'drill'
  | 'mock'
  | 'challenges'
  | 'graveyard'
  | 'bank';

// BPMN Spot-the-Trap visual challenge types
export type BpmnNodeKind =
  | 'start'
  | 'start-message'
  | 'end'
  | 'end-terminate'
  | 'end-error'
  | 'task-service'
  | 'task-user'
  | 'task-receive'
  | 'task-script'
  | 'call-activity'
  | 'gw-xor'
  | 'gw-and'
  | 'gw-or'
  | 'gw-event'
  | 'event-timer-int'
  | 'event-timer-nonint'
  | 'event-error-bound'
  | 'event-msg-bound'
  | 'subprocess'
  | 'event-subprocess';

export interface BpmnVisualNode {
  id: string;
  kind: BpmnNodeKind;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  clickable?: boolean;
  hotkey?: string;
}

export interface BpmnVisualEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
  isDefault?: boolean;
  points?: [number, number][];
}

export interface BpmnTrapChallenge {
  id: string;
  title: string;
  tag: string;
  scenario: string;
  question: string;
  viewBox: string;
  nodes: BpmnVisualNode[];
  edges: BpmnVisualEdge[];
  configSnippet?: CodeSnippet;
  correctNodeId: string;
  nodeFeedback: Record<string, string>;
  zeebeTrace: string[];
  ruleSummary: string;
}

// FEEL Sandbox & Quiz challenge types
export interface FeelChallenge {
  id: string;
  mode: 'predict' | 'fix';
  title: string;
  tag: string;
  scenario: string;
  contextJson: Record<string, unknown>;
  starterExpression: string;
  // For 'predict' mode
  options?: { label: 'A' | 'B' | 'C' | 'D'; valueDisplay: string; rationale: string }[];
  correctOptionIndex?: 0 | 1 | 2 | 3;
  // For 'fix' mode
  expectedOutput?: unknown;
  testCases?: { name: string; context: Record<string, unknown>; expected: unknown }[];
  solutionExpression: string;
  explanation: string;
}
