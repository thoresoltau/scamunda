import type { BpmnTrapChallenge, BpmnVisualNode } from '../types';

interface BpmnDiagramProps {
  challenge: BpmnTrapChallenge;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

function getAnchor(node: BpmnVisualNode, target: BpmnVisualNode): [number, number] {
  const dx = target.x - node.x;
  const dy = target.y - node.y;

  if (
    node.kind === 'task-service' ||
    node.kind === 'task-user' ||
    node.kind === 'task-receive' ||
    node.kind === 'task-script' ||
    node.kind === 'call-activity' ||
    node.kind === 'subprocess' ||
    node.kind === 'event-subprocess'
  ) {
    const hw = (node.w ?? 140) / 2;
    const hh = (node.h ?? 60) / 2;
    if (Math.abs(dx) * hh >= Math.abs(dy) * hw) {
      return [node.x + Math.sign(dx) * hw, node.y];
    }
    return [node.x, node.y + Math.sign(dy) * hh];
  }

  if (node.kind.startsWith('gw-')) {
    const r = 26;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return [node.x + Math.sign(dx) * r, node.y];
    }
    return [node.x, node.y + Math.sign(dy) * r];
  }

  // Events (circles)
  const r = node.kind.includes('bound') ? 16 : 20;
  const len = Math.hypot(dx, dy) || 1;
  return [node.x + (dx / len) * r, node.y + (dy / len) * r];
}

export function BpmnDiagram({
  challenge,
  selectedNodeId,
  onSelectNode,
}: BpmnDiagramProps) {
  const nodeMap = new Map(challenge.nodes.map((n) => [n.id, n]));
  const revealed = selectedNodeId !== null;

  // Render subprocess backgrounds first so tasks inside appear on top
  const sortedNodes = [...challenge.nodes].sort((a, b) => {
    const aSub = a.kind === 'subprocess' || a.kind === 'event-subprocess' ? 0 : 1;
    const bSub = b.kind === 'subprocess' || b.kind === 'event-subprocess' ? 0 : 1;
    if (aSub !== bSub) return aSub - bSub;
    const aBound = a.kind.includes('bound') || a.kind === 'event-timer-nonint' ? 2 : 1;
    const bBound = b.kind.includes('bound') || b.kind === 'event-timer-nonint' ? 2 : 1;
    return aBound - bBound;
  });

  const getNodeStyle = (node: BpmnVisualNode) => {
    const isCorrect = node.id === challenge.correctNodeId;
    const isSelected = node.id === selectedNodeId;

    if (revealed && isCorrect) {
      return {
        stroke: '#10b981',
        fill: 'rgba(16, 185, 129, 0.14)',
        badgeBg: '#10b981',
        badgeText: '#052e16',
      };
    }
    if (revealed && isSelected && !isCorrect) {
      return {
        stroke: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.14)',
        badgeBg: '#f43f5e',
        badgeText: '#fff1f2',
      };
    }
    if (node.clickable) {
      return {
        stroke: '#67EBFC',
        fill: '#264044',
        badgeBg: '#67EBFC',
        badgeText: '#142325',
      };
    }
    return {
      stroke: '#7A9396',
      fill: '#1E3133',
      badgeBg: '#3f3f46',
      badgeText: '#e4e4e7',
    };
  };

  return (
    <div className="rounded-xl border border-[#7BC0C9]/20 bg-[#162628] p-3 overflow-x-auto">
      <svg
        role="group"
        aria-label={`BPMN Diagram: ${challenge.title}`}
        viewBox={challenge.viewBox}
        className="w-full min-w-[640px] h-auto select-none"
      >
        <title>{`BPMN Diagram: ${challenge.title}`}</title>
        <defs>
          <marker
            id="bpmn-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#7BC0C9" />
          </marker>
          <pattern id="bpmn-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.8" fill="rgba(255,255,255,0.06)" />
          </pattern>
        </defs>

        <rect width="100%" height="100%" fill="url(#bpmn-grid)" />

        {/* Edges */}
        {challenge.edges.map((edge, idx) => {
          const fromNode = nodeMap.get(edge.from);
          const toNode = nodeMap.get(edge.to);
          if (!fromNode || !toNode) return null;

          const [x1, y1] = getAnchor(fromNode, toNode);
          const [x2, y2] = getAnchor(toNode, fromNode);

          // Orthogonal elbow when vertical difference is significant
          const useElbow = Math.abs(y2 - y1) > 25 && Math.abs(x2 - x1) > 40;
          const midX = x1 + (x2 - x1) * 0.45;
          const d = useElbow
            ? `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`
            : `M ${x1} ${y1} L ${x2} ${y2}`;

          const labelX = useElbow ? midX + 6 : (x1 + x2) / 2;
          const labelY = useElbow ? (y1 < y2 ? y2 - 8 : y2 - 8) : (y1 + y2) / 2 - 8;

          return (
            <g key={`${edge.from}-${edge.to}-${idx}`}>
              <path
                d={d}
                fill="none"
                stroke="#7BC0C9"
                strokeWidth="1.75"
                strokeDasharray={edge.dashed ? '5 4' : undefined}
                markerEnd="url(#bpmn-arrow)"
              />
              {edge.isDefault && (
                <line
                  x1={x1 + 10}
                  y1={y1 + 6}
                  x2={x1 + 18}
                  y2={y1 - 6}
                  stroke="#f59e0b"
                  strokeWidth="2"
                />
              )}
              {edge.label && (
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={useElbow ? 'start' : 'middle'}
                  className="fill-amber-300/90 font-mono text-[10px]"
                >
                  {edge.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Nodes */}
        {sortedNodes.map((node) => {
          const style = getNodeStyle(node);
          const interactive = Boolean(node.clickable && !revealed);

          const handleClick = () => {
            if (interactive) onSelectNode(node.id);
          };

          const commonGroupProps = interactive
            ? {
                onClick: handleClick,
                role: 'button' as const,
                tabIndex: 0,
                'aria-label': `Select ${node.label} (hotkey ${node.hotkey ?? ''})`,
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleClick();
                  }
                },
                className: 'cursor-pointer group',
              }
            : {};

          const w = node.w ?? 140;
          const h = node.h ?? 60;

          return (
            <g key={node.id} {...commonGroupProps}>
              {/* Subprocess Container */}
              {(node.kind === 'subprocess' || node.kind === 'event-subprocess') && (
                <>
                  <rect
                    x={node.x - w / 2}
                    y={node.y - h / 2}
                    width={w}
                    height={h}
                    rx={12}
                    fill={style.fill}
                    fillOpacity={0.55}
                    stroke={style.stroke}
                    strokeWidth={node.clickable ? 2 : 1.5}
                    strokeDasharray={node.kind === 'event-subprocess' ? '6 4' : undefined}
                  />
                  <text
                    x={node.x - w / 2 + 12}
                    y={node.y - h / 2 + 20}
                    className="fill-zinc-200 font-mono text-[11px] font-semibold"
                  >
                    {node.label}
                  </text>
                </>
              )}

              {/* Task Rectangles */}
              {(node.kind === 'task-service' ||
                node.kind === 'task-user' ||
                node.kind === 'task-receive' ||
                node.kind === 'task-script' ||
                node.kind === 'call-activity') && (
                <>
                  <rect
                    x={node.x - w / 2}
                    y={node.y - h / 2}
                    width={w}
                    height={h}
                    rx={8}
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth={node.kind === 'call-activity' ? 3 : node.clickable ? 2 : 1.5}
                  />
                  {/* Small BPMN task type badge top-left */}
                  <text
                    x={node.x - w / 2 + 8}
                    y={node.y - h / 2 + 14}
                    className="fill-zinc-400 font-mono text-[9px] uppercase"
                  >
                    {node.kind === 'task-service' && '⚙ svc'}
                    {node.kind === 'task-user' && '👤 user'}
                    {node.kind === 'task-receive' && '✉ recv'}
                    {node.kind === 'task-script' && 'ƒ script'}
                    {node.kind === 'call-activity' && '⊞ call'}
                  </text>
                  <text
                    x={node.x}
                    y={node.sublabel ? node.y + 1 : node.y + 5}
                    textAnchor="middle"
                    className="fill-zinc-100 text-[12px] font-semibold"
                  >
                    {node.label}
                  </text>
                  {node.sublabel && (
                    <text
                      x={node.x}
                      y={node.y + 17}
                      textAnchor="middle"
                      className="fill-zinc-400 font-mono text-[10px]"
                    >
                      {node.sublabel}
                    </text>
                  )}
                </>
              )}

              {/* Gateways (Diamonds) */}
              {node.kind.startsWith('gw-') && (
                <>
                  <polygon
                    points={`${node.x},${node.y - 26} ${node.x + 26},${node.y} ${node.x},${node.y + 26} ${node.x - 26},${node.y}`}
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth={node.clickable ? 2.2 : 1.75}
                  />
                  {node.kind === 'gw-xor' && (
                    <text
                      x={node.x}
                      y={node.y + 6}
                      textAnchor="middle"
                      className="fill-zinc-100 font-mono text-[18px] font-bold"
                    >
                      ×
                    </text>
                  )}
                  {node.kind === 'gw-and' && (
                    <text
                      x={node.x}
                      y={node.y + 7}
                      textAnchor="middle"
                      className="fill-zinc-100 font-mono text-[20px] font-bold"
                    >
                      +
                    </text>
                  )}
                  {node.kind === 'gw-or' && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={9}
                      fill="none"
                      stroke="#f4f4f5"
                      strokeWidth="2.5"
                    />
                  )}
                  {node.kind === 'gw-event' && (
                    <>
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={12}
                        fill="none"
                        stroke="#f4f4f5"
                        strokeWidth="1.4"
                      />
                      <polygon
                        points={`${node.x},${node.y - 7} ${node.x + 7},${node.y - 2} ${node.x + 4},${node.y + 6} ${node.x - 4},${node.y + 6} ${node.x - 7},${node.y - 2}`}
                        fill="none"
                        stroke="#f4f4f5"
                        strokeWidth="1.4"
                      />
                    </>
                  )}
                  <text
                    x={node.x}
                    y={node.y + 42}
                    textAnchor="middle"
                    className="fill-zinc-300 font-mono text-[10.5px]"
                  >
                    {node.label}
                  </text>
                </>
              )}

              {/* Events (Start / End / Catch / Boundary) */}
              {(node.kind === 'start' ||
                node.kind === 'start-message' ||
                node.kind === 'end' ||
                node.kind === 'end-terminate' ||
                node.kind === 'end-error' ||
                node.kind === 'event-timer-int' ||
                node.kind === 'event-timer-nonint' ||
                node.kind === 'event-error-bound' ||
                node.kind === 'event-msg-bound') && (
                <>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={node.kind.includes('bound') || node.kind === 'event-timer-nonint' ? 16 : 20}
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth={node.kind.startsWith('end') ? 3.5 : 2}
                    strokeDasharray={node.kind === 'event-timer-nonint' ? '4 2.5' : undefined}
                  />
                  {(node.kind === 'event-timer-int' ||
                    node.kind === 'event-timer-nonint' ||
                    node.kind === 'event-error-bound' ||
                    node.kind === 'event-msg-bound') && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={node.kind.includes('bound') || node.kind === 'event-timer-nonint' ? 12.5 : 16}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth="1.2"
                      strokeDasharray={node.kind === 'event-timer-nonint' ? '3 2' : undefined}
                    />
                  )}
                  {(node.kind === 'event-timer-int' || node.kind === 'event-timer-nonint') && (
                    <text
                      x={node.x}
                      y={node.y + 4}
                      textAnchor="middle"
                      className="fill-amber-300 text-[12px]"
                    >
                      ⏱
                    </text>
                  )}
                  {(node.kind === 'event-error-bound' || node.kind === 'end-error') && (
                    <text
                      x={node.x}
                      y={node.y + 4}
                      textAnchor="middle"
                      className="fill-rose-400 text-[13px] font-bold"
                    >
                      ⚡
                    </text>
                  )}
                  {node.kind === 'end-terminate' && (
                    <circle cx={node.x} cy={node.y} r={10} fill="#f43f5e" />
                  )}
                  <text
                    x={node.x}
                    y={
                      node.kind.includes('bound') || node.kind === 'event-timer-nonint'
                        ? node.y + 30
                        : node.y + 36
                    }
                    textAnchor="middle"
                    className="fill-zinc-300 font-mono text-[10px]"
                  >
                    {node.label}
                  </text>
                </>
              )}

              {/* Clickable Hotkey Pill */}
              {node.clickable && node.hotkey && (
                <g
                  transform={`translate(${
                    node.kind === 'subprocess' || node.kind === 'event-subprocess'
                      ? node.x + w / 2 - 18
                      : node.kind.startsWith('task') || node.kind === 'call-activity'
                        ? node.x + w / 2 - 14
                        : node.x + 18
                  }, ${
                    node.kind === 'subprocess' || node.kind === 'event-subprocess'
                      ? node.y - h / 2 + 16
                      : node.kind.startsWith('task') || node.kind === 'call-activity'
                        ? node.y - h / 2 + 14
                        : node.y - 18
                  })`}
                >
                  <circle r="10" fill={style.badgeBg} />
                  <text
                    y="3.5"
                    textAnchor="middle"
                    fill={style.badgeText}
                    className="font-mono text-[10px] font-bold"
                  >
                    {node.hotkey}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
