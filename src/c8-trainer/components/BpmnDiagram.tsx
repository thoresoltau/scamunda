import type { Diagram, DiagramNode } from '../lib/types';

export interface Hotspot {
  target: string;
  badge: string;
  label: string;
  state: 'open' | 'picked' | 'right' | 'wrong' | 'idle';
  onSelect?: () => void;
}

const EVENT_R = 17;
const GATEWAY_R = 24;

const isEvent = (n: DiagramNode) => ['start', 'catch', 'throw', 'end', 'boundary', 'boundary-ni'].includes(n.kind);
const isBoundary = (n: DiagramNode) => n.kind.startsWith('boundary');

function half(n: DiagramNode): [number, number] {
  if (isEvent(n)) return [EVENT_R, EVENT_R];
  if (n.kind === 'gateway') return [GATEWAY_R, GATEWAY_R];
  return [(n.w ?? 106) / 2, (n.h ?? 58) / 2];
}

/** 16x16 glyphs, centred on 0/0. Filled ones are BPMN "throwing" or solid symbols. */
const ICONS: Record<string, string> = {
  timer: 'M0-7A7 7 0 1 1 0 7A7 7 0 1 1 0-7M0-4V0L3 2',
  message: 'M-7-5H7V5H-7ZM-7-5L0 1L7-5',
  receive: 'M-7-5H7V5H-7ZM-7-5L0 1L7-5',
  send: 'M-7-5H7V5H-7ZM-7-5L0 1L7-5',
  error: 'M-6 6L-3-6L2 1L6-6L3 6L-2-1Z',
  escalation: 'M0-7L5 6L0 1L-5 6Z',
  signal: 'M0-6L6 5H-6Z',
  terminate: 'M0-8A8 8 0 1 1 0 8A8 8 0 1 1 0-8',
  compensation: 'M0-5V5L-6 0ZM6-5V5L0 0Z',
  service: 'M0-3A3 3 0 1 1 0 3A3 3 0 1 1 0-3M0-7V-5M0 5V7M-7 0H-5M5 0H7M-5-5L-3.5-3.5M3.5 3.5L5 5M-5 5L-3.5 3.5M3.5-3.5L5-5',
  user: 'M0-7A3 3 0 1 1 0-1A3 3 0 1 1 0-7M-6 7C-6 0 6 0 6 7Z',
  script: 'M-5-7H5V7H-5ZM-2-3H2M-2 0H2M-2 3H2',
  rule: 'M-7-5H7V5H-7ZM-7-2H7M-2-5V5',
  xor: 'M-7-7L7 7M7-7L-7 7',
  and: 'M0-10V10M-10 0H10',
  or: 'M0-9A9 9 0 1 1 0 9A9 9 0 1 1 0-9',
  event: 'M0-11A11 11 0 1 1 0 11A11 11 0 1 1 0-11M0-6L6-1.5L4 5.5H-4L-6-1.5Z',
};

function route(a: DiagramNode, b: DiagramNode): string {
  const [aw, ah] = half(a);
  const [bw, bh] = half(b);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const down = Math.sign(dy);
  if (Math.abs(dy) < 2) return `M${a.x + aw} ${a.y}H${b.x - bw}`;
  if (Math.abs(dx) < 2) return `M${a.x} ${a.y + down * ah}V${b.y - down * bh}`;
  if (a.kind === 'gateway' || isBoundary(a)) return `M${a.x} ${a.y + down * ah}V${b.y}H${b.x - bw}`;
  if (b.kind === 'gateway') return `M${a.x + aw} ${a.y}H${b.x}V${b.y - down * bh}`;
  const mid = (a.x + aw + b.x - bw) / 2;
  return `M${a.x + aw} ${a.y}H${mid}V${b.y}H${b.x - bw}`;
}

function wrap(text: string, max = 13): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length < max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

function Shape({ n }: { n: DiagramNode }) {
  const [w, h] = half(n);
  const solid = n.kind === 'throw' || n.icon === 'terminate' || n.icon === 'send' || (n.kind === 'end' && n.icon);
  if (isEvent(n)) {
    const double = ['catch', 'throw', 'boundary', 'boundary-ni'].includes(n.kind);
    return (
      <g className={`ev ${n.kind}`}>
        <circle r={EVENT_R} />
        {double && <circle r={EVENT_R - 3.5} />}
        {n.icon && <path className={solid ? 'icon solid' : 'icon'} d={ICONS[n.icon]} />}
      </g>
    );
  }
  if (n.kind === 'gateway') {
    return (
      <g>
        <path d={`M0-${h}L${w} 0L0 ${h}L-${w} 0Z`} />
        {n.icon && <path className={`icon ${n.icon}`} d={ICONS[n.icon]} />}
      </g>
    );
  }
  const container = n.kind === 'sub' || n.kind === 'event-sub';
  const lines = wrap(n.label ?? '');
  return (
    <g className={n.kind}>
      <rect x={-w} y={-h} width={2 * w} height={2 * h} rx={8} />
      {container ? (
        <text x={-w + 12} y={-h + 20} textAnchor="start">{n.label}</text>
      ) : (
        <text>{lines.map((line, i) => <tspan key={line} x={0} y={(i - (lines.length - 1) / 2) * 15 + 5}>{line}</tspan>)}</text>
      )}
      {!container && n.icon && <path className={solid ? 'icon solid' : 'icon'} transform={`translate(${-w + 12} ${-h + 12}) scale(.75)`} d={ICONS[n.icon]} />}
      {n.marker === 'compensation' && <path className="icon" transform={`translate(0 ${h - 8}) scale(.7)`} d={ICONS.compensation} />}
    </g>
  );
}

function OuterLabel({ n }: { n: DiagramNode }) {
  if (!n.label || n.kind === 'task' || n.kind === 'sub' || n.kind === 'event-sub') return null;
  if (n.kind === 'gateway') return <text x={n.x + 16} y={n.y - 18} textAnchor="start">{n.label}</text>;
  if (isBoundary(n)) return <text x={n.x + 23} y={n.y + 16} textAnchor="start">{n.label}</text>;
  return <text x={n.x} y={n.y + EVENT_R + 16}>{n.label}</text>;
}

/** Nodes of `kind: sub` must come before their content, SVG paints in order. */
export function BpmnDiagram({ diagram, hotspots }: { diagram: Diagram; hotspots: Hotspot[] }) {
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]));
  return (
    <div className="diagram" tabIndex={0} role="group" aria-label="BPMN diagram">
      <svg viewBox={`0 0 ${diagram.w} ${diagram.h}`} style={{ minWidth: diagram.w * 0.85 }}>
        <defs>
          <marker id="arrow" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" orient="auto">
            <path d="M0 0L8 4L0 8Z" />
          </marker>
        </defs>
        {diagram.nodes.filter((n) => n.kind === 'sub').map((n) => (
          <g key={n.id} transform={`translate(${n.x} ${n.y})`} className="node"><Shape n={n} /></g>
        ))}
        {diagram.edges.map((e) => {
          const a = byId.get(e.from)!;
          const b = byId.get(e.to)!;
          return (
            <g key={`${e.from}>${e.to}`} className="edge">
              <path d={route(a, b)} markerEnd="url(#arrow)" strokeDasharray={e.dashed ? '3 4' : undefined} />
              {e.label && <text x={a.x + 8} y={b.y - 6} textAnchor="start">{e.label}</text>}
            </g>
          );
        })}
        {diagram.nodes.map((n) => {
          const spot = hotspots.find((h) => h.target === n.id);
          const [w, h] = half(n);
          const at = `translate(${n.x} ${n.y})`;
          const shape = n.kind !== 'sub' && <Shape n={n} />;
          if (!spot) return <g key={n.id} transform={at} className="node">{shape}</g>;
          const badge = (
            <g className="badge" transform={n.kind === 'gateway' ? `translate(${-w * 0.75} ${-h * 0.75})` : `translate(${w} ${-h})`} aria-hidden="true">
              <circle r={10} />
              <text y={4}>{spot.badge}</text>
            </g>
          );
          if (!spot.onSelect) return <g key={n.id} transform={at} className={`node spot ${spot.state}`}>{shape}{badge}</g>;
          return (
            <g
              key={n.id} transform={at} className={`node spot ${spot.state}`}
              role="button" tabIndex={0} aria-label={spot.label} onClick={spot.onSelect}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                spot.onSelect!();
              }}
            >
              {shape}
              {badge}
            </g>
          );
        })}
        {diagram.nodes.map((n) => <OuterLabel key={n.id} n={n} />)}
      </svg>
    </div>
  );
}
