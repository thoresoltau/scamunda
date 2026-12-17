import { describe, expect, it } from 'vitest';
import { BPMN_TRAP_CHALLENGES } from '../data/challenges/bpmnTraps';
import { FEEL_CHALLENGES } from '../data/challenges/feelChallenges';
import { SEEDED_QUESTIONS } from '../data/questions';
import { deepEqualFeel, evalFeelExpression } from '../lib/feel';
import { buildWeightedMockExam } from '../lib/storage';
import { DOMAINS } from '../types';

describe('Camunda 8.8 Official Blueprint & Question Bank Integrity', () => {
  it('matches the exact 8 official Camunda 8.8 blueprint domains summing to 100% and 60 mock questions', () => {
    expect(DOMAINS).toHaveLength(8);
    expect(DOMAINS.reduce((s, d) => s + d.weight, 0)).toBe(100);
    expect(DOMAINS.reduce((s, d) => s + d.mockCount, 0)).toBe(60);
  });

  it('has 190 unique, structurally valid questions with all 4 rationales and trap summaries', () => {
    expect(SEEDED_QUESTIONS.length).toBe(190);
    const ids = new Set<string>();
    const validDomains = new Set(DOMAINS.map((d) => d.id));

    for (const q of SEEDED_QUESTIONS) {
      expect(ids.has(q.id), `Duplicate ID: ${q.id}`).toBe(false);
      ids.add(q.id);
      expect(validDomains.has(q.domain), `Invalid domain on ${q.id}`).toBe(true);
      expect(q.prompt.trim().length).toBeGreaterThan(20);
      expect(q.options).toHaveLength(4);
      expect(q.options.map((o) => o.label)).toEqual(['A', 'B', 'C', 'D']);
      expect([0, 1, 2, 3]).toContain(q.correctIndex);
      const uniqueOptionTexts = new Set(q.options.map((o) => o.text.trim()));
      expect(uniqueOptionTexts.size, `Duplicate option text on ${q.id}`).toBe(4);
      for (const opt of q.options) {
        expect(opt.text.trim().length).toBeGreaterThan(2);
        expect(opt.rationale.trim().length).toBeGreaterThan(10);
      }
      expect(q.trapSummary.trap.trim().length).toBeGreaterThan(10);
      expect(q.trapSummary.reality.trim().length).toBeGreaterThan(10);
    }
  });

  it('distributes correct answers fairly across A, B, C, and D (no answer-letter bias)', () => {
    const counts = [0, 0, 0, 0];
    for (const q of SEEDED_QUESTIONS) {
      counts[q.correctIndex] += 1;
    }
    const minShare = Math.floor(SEEDED_QUESTIONS.length * 0.18);
    for (const c of counts) {
      expect(c).toBeGreaterThanOrEqual(minShare);
    }
  });

  it('includes at least 20 Boss Fights and sufficient questions per domain for weighted mocks', () => {
    const bossCount = SEEDED_QUESTIONS.filter((q) => q.bossFight).length;
    expect(bossCount).toBe(20);

    for (const d of DOMAINS) {
      const domainQs = SEEDED_QUESTIONS.filter((q) => q.domain === d.id);
      expect(
        domainQs.length,
        `Domain ${d.id} has fewer questions than mockCount`
      ).toBeGreaterThanOrEqual(d.mockCount);
    }
  });

  it('builds a weighted 60-question mock exam matching exact blueprint domain counts with no duplicates', () => {
    const mock = buildWeightedMockExam(SEEDED_QUESTIONS);
    expect(mock).toHaveLength(60);
    expect(new Set(mock.map((q) => q.id)).size).toBe(60);

    for (const d of DOMAINS) {
      const drawn = mock.filter((q) => q.domain === d.id).length;
      expect(drawn, `Mock draw mismatch on ${d.id}`).toBe(d.mockCount);
    }
  });

  it('validates all BPMN Spot-the-Trap challenges (clickable nodes, hotkeys, edges, feedback)', () => {
    expect(BPMN_TRAP_CHALLENGES.length).toBeGreaterThanOrEqual(6);
    for (const c of BPMN_TRAP_CHALLENGES) {
      const nodeIds = new Set(c.nodes.map((n) => n.id));
      expect(nodeIds.has(c.correctNodeId)).toBe(true);
      const clickable = c.nodes.filter((n) => n.clickable);
      expect(clickable.length).toBe(4);
      for (const n of clickable) {
        expect(c.nodeFeedback[n.id]?.trim().length).toBeGreaterThan(10);
      }
      for (const e of c.edges) {
        expect(nodeIds.has(e.from)).toBe(true);
        expect(nodeIds.has(e.to)).toBe(true);
      }
      expect(c.zeebeTrace.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('verifies all FEEL Fix challenges fail on starter and pass 100% of test cases on solution', () => {
    const fixChallenges = FEEL_CHALLENGES.filter((c) => c.mode === 'fix');
    expect(fixChallenges.length).toBeGreaterThanOrEqual(6);

    for (const fc of fixChallenges) {
      expect(fc.testCases && fc.testCases.length > 0).toBe(true);
      const starterPassesAll = fc.testCases!.every((tc) => {
        const res = evalFeelExpression(fc.starterExpression, tc.context);
        return res.ok && deepEqualFeel(res.value, tc.expected);
      });
      expect(starterPassesAll, `Starter should fail on ${fc.id}`).toBe(false);

      for (const tc of fc.testCases!) {
        const res = evalFeelExpression(fc.solutionExpression, tc.context);
        expect(res.ok, `Solution errored on ${fc.id} (${tc.name}): ${res.error}`).toBe(true);
        expect(
          deepEqualFeel(res.value, tc.expected),
          `Solution mismatch on ${fc.id} (${tc.name})`
        ).toBe(true);
      }
    }
  });

  it('verifies all FEEL Predict challenges match live feelin output and avoid single-letter bias', () => {
    const predictChallenges = FEEL_CHALLENGES.filter((c) => c.mode === 'predict');
    expect(predictChallenges.length).toBeGreaterThanOrEqual(6);

    const correctIndices = new Set<number>();
    for (const pc of predictChallenges) {
      expect(pc.options).toHaveLength(4);
      expect(pc.correctOptionIndex).toBeDefined();
      correctIndices.add(pc.correctOptionIndex!);
      const res = evalFeelExpression(pc.starterExpression, pc.contextJson);
      expect(res.ok, `Predict errored on ${pc.id}`).toBe(true);
      const expectedJson = JSON.parse(pc.options![pc.correctOptionIndex!].valueDisplay);
      expect(
        deepEqualFeel(res.value, expectedJson),
        `Predict output mismatch on ${pc.id}: got ${JSON.stringify(res.value)}`
      ).toBe(true);
    }
    expect(correctIndices.size).toBeGreaterThanOrEqual(3);
  });
});
