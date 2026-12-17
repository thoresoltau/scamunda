import type { DomainId } from './blueprint';

export interface Option {
  text: string;
  correct: boolean;
  why: string;
  target?: string;
}

export interface DiagramNode {
  id: string;
  kind: 'start' | 'catch' | 'throw' | 'end' | 'boundary' | 'boundary-ni' | 'task' | 'gateway' | 'sub' | 'event-sub';
  icon?: string;
  marker?: 'parallel' | 'sequential' | 'adhoc' | 'compensation';
  x: number;
  y: number;
  w?: number;
  h?: number;
  label?: string;
}

export interface Diagram {
  w: number;
  h: number;
  nodes: DiagramNode[];
  edges: { from: string; to: string; label?: string; dashed?: boolean }[];
}

interface ItemBase {
  id: string;
  domain: DomainId;
  topic: string;
  scenario: string;
  trap: string;
  reality: string;
  ref: string;
}

export interface Question extends ItemBase {
  code?: string;
  question: string;
  options: Option[];
  diagram?: Diagram;
}

/** Type an expression that yields `expected` for every case. */
export interface FeelFix extends ItemBase {
  broken: string;
  solution: string;
  cases: { context: Record<string, unknown>; expected: unknown }[];
}

export type Item = Question | FeelFix;

export const isFix = (item: Item): item is FeelFix => 'cases' in item;
