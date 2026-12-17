/** Weights: official 8.8 exam blueprint (camunda/, March 2026), 8 topics mapped onto 6 domains. */
export const DOMAINS = [
  { id: 'bpmn', name: 'BPMN & execution semantics', short: 'BPMN', weight: 37 },
  { id: 'dmn', name: 'Decisions & business rules', short: 'DMN', weight: 11 },
  { id: 'forms', name: 'Forms & human workflow', short: 'Forms', weight: 5 },
  { id: 'connectors', name: 'Connectors, AI & integrations', short: 'Connectors', weight: 6 },
  { id: 'workers', name: 'Extensions, workers & APIs', short: 'Workers', weight: 25 },
  { id: 'lifecycle', name: 'Lifecycle & operations', short: 'Lifecycle', weight: 16 },
] as const;

export type DomainId = (typeof DOMAINS)[number]['id'];

export const EXAM_QUESTIONS = 60;
export const EXAM_MINUTES = 75;
export const PASS_RATIO = 0.65;

export const domainName = (id: DomainId): string => DOMAINS.find((d) => d.id === id)!.name;

/** Largest remainder, ties go to the heavier domain. */
export function quotas(total: number = EXAM_QUESTIONS): Record<DomainId, number> {
  const rows = DOMAINS.map((d) => {
    const scaled = d.weight * total;
    return { id: d.id, weight: d.weight, n: Math.floor(scaled / 100), rest: scaled % 100 };
  });
  let open = total - rows.reduce((sum, r) => sum + r.n, 0);
  for (const row of [...rows].sort((a, b) => b.rest - a.rest || b.weight - a.weight)) {
    if (open-- <= 0) break;
    row.n++;
  }
  return Object.fromEntries(rows.map((r) => [r.id, r.n])) as Record<DomainId, number>;
}
