import { useMemo, type KeyboardEvent } from 'react';
import type { GraphEdge, GraphNode, GraphOrigin } from '../domain/models';

export type GraphSelection =
  | { kind: 'node'; value: GraphNode }
  | { kind: 'edge'; value: GraphEdge };

interface ProjectGraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected: GraphSelection | null;
  onSelect: (selection: GraphSelection) => void;
}

interface Point {
  x: number;
  y: number;
}

const WIDTH = 1_000;
const HEIGHT = 610;

const originColors: Record<GraphOrigin, { fill: string; stroke: string }> = {
  baseline: { fill: '#e0ebe6', stroke: '#246555' },
  project_context: { fill: '#e3f3f8', stroke: '#265f78' },
  focus_regulation: { fill: '#fff3d7', stroke: '#8d5d13' },
  project_overlay: { fill: '#f4e8fb', stroke: '#76518f' },
};

function shortLabel(label: string): string {
  return label.length > 24 ? `${label.slice(0, 22)}…` : label;
}

export function ProjectGraphCanvas({ nodes, edges, selected, onSelect }: ProjectGraphCanvasProps) {
  const positions = useMemo(() => {
    const byOrigin = new Map<GraphOrigin, GraphNode[]>();
    for (const node of nodes) {
      const group = byOrigin.get(node.origin) ?? [];
      group.push(node);
      byOrigin.set(node.origin, group);
    }

    const result = new Map<string, Point>();
    const orderedOrigins: GraphOrigin[] = [
      'baseline',
      'project_context',
      'focus_regulation',
      'project_overlay',
    ];
    const columns = orderedOrigins.filter((origin) => (byOrigin.get(origin)?.length ?? 0) > 0);
    const columnWidth = WIDTH / Math.max(columns.length, 1);

    columns.forEach((origin, columnIndex) => {
      const group = byOrigin.get(origin) ?? [];
      group.forEach((node, rowIndex) => {
        const spacing = HEIGHT / (group.length + 1);
        result.set(node.id, {
          x: columnWidth * columnIndex + columnWidth / 2,
          y: spacing * (rowIndex + 1),
        });
      });
    });
    return result;
  }, [nodes]);

  const selectWithKeyboard = (
    event: KeyboardEvent<SVGGElement>,
    selection: GraphSelection,
  ) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onSelect(selection);
  };

  if (nodes.length === 0) {
    return (
      <div className="graph-canvas graph-canvas--empty">
        <p>Tidak ada node yang cocok dengan filter aktif.</p>
      </div>
    );
  }

  return (
    <div className="graph-canvas" aria-label="Visualisasi graph proyek">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-labelledby="project-graph-title">
        <title id="project-graph-title">
          Graph entity dan relasi proyek. Pilih node atau edge untuk melihat provenance.
        </title>
        <defs>
          <marker
            id="graph-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
          </marker>
        </defs>

        {edges.map((edge) => {
          const start = positions.get(edge.sourceId);
          const end = positions.get(edge.targetId);
          if (!start || !end) return null;
          const isSelected = selected?.kind === 'edge' && selected.value.id === edge.id;
          const stroke = originColors[edge.origin].stroke;
          return (
            <g
              key={edge.id}
              role="button"
              tabIndex={0}
              aria-label={`Relasi ${edge.label}`}
              className={`graph-edge${isSelected ? ' graph-edge--selected' : ''}`}
              onClick={() => onSelect({ kind: 'edge', value: edge })}
              onKeyDown={(event) => selectWithKeyboard(event, { kind: 'edge', value: edge })}
            >
              <line
                className="graph-edge__hit-area"
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
              />
              <line
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke={stroke}
                strokeWidth={isSelected ? 5 : edge.changeStatus === 'unchanged' ? 2 : 3}
                strokeDasharray={edge.changeStatus === 'removed' || edge.changeStatus === 'unverified' ? '8 6' : undefined}
                markerEnd="url(#graph-arrow)"
              />
              <text x={(start.x + end.x) / 2} y={(start.y + end.y) / 2 - 7}>
                {shortLabel(edge.label)}
              </text>
            </g>
          );
        })}

        {nodes.map((node) => {
          const point = positions.get(node.id);
          if (!point) return null;
          const color = originColors[node.origin];
          const isSelected = selected?.kind === 'node' && selected.value.id === node.id;
          return (
            <g
              key={node.id}
              role="button"
              tabIndex={0}
              aria-label={`Node ${node.label}`}
              className={`graph-node${isSelected ? ' graph-node--selected' : ''}`}
              transform={`translate(${point.x} ${point.y})`}
              onClick={() => onSelect({ kind: 'node', value: node })}
              onKeyDown={(event) => selectWithKeyboard(event, { kind: 'node', value: node })}
            >
              <circle
                r={isSelected ? 34 : 29}
                fill={color.fill}
                stroke={node.changeStatus === 'conflict' ? '#9a332c' : color.stroke}
                strokeWidth={isSelected ? 5 : node.changeStatus === 'unchanged' ? 2 : 3}
                strokeDasharray={node.changeStatus === 'removed' || node.changeStatus === 'unverified' ? '6 4' : undefined}
              />
              <text className="graph-node__type" textAnchor="middle" y={-3}>
                {node.type.split(':')[0]}
              </text>
              <text className="graph-node__label" textAnchor="middle" y={48}>
                {shortLabel(node.label)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
