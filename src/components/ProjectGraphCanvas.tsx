import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { GraphEdge, GraphNode, GraphOrigin } from '../domain/models';

export type GraphSelection =
  | { kind: 'node'; value: GraphNode }
  | { kind: 'edge'; value: GraphEdge };

interface ProjectGraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected: GraphSelection | null;
  onSelect: (selection: GraphSelection) => void;
  onClearSelection: () => void;
}

interface CanvasNode extends d3.SimulationNodeDatum {
  id: string;
  raw: GraphNode;
}

interface CanvasEdge extends d3.SimulationLinkDatum<CanvasNode> {
  id: string;
  raw: GraphEdge;
  source: string | CanvasNode;
  target: string | CanvasNode;
  parallelIndex: number;
  parallelCount: number;
}

interface StoredPosition {
  x: number;
  y: number;
  fixed: boolean;
}

const nodeTypeColors: Record<string, string> = {
  entity: '#245f8f',
  obligation: '#8a5a16',
  concept: '#28735d',
  'stakeholder:institution': '#1e5b9f',
  'stakeholder:industry': '#137d65',
  'stakeholder:vendor': '#8d5d13',
  'stakeholder:public_group': '#76518f',
};

const originStrokes: Record<GraphOrigin, string> = {
  baseline: '#246555',
  project_context: '#265f78',
  focus_regulation: '#8d5d13',
  project_overlay: '#76518f',
};

function nodeColor(node: GraphNode): string {
  return nodeTypeColors[node.type.toLocaleLowerCase('id-ID')] ?? '#5c6775';
}

function shortLabel(label: string, maximumLength = 26): string {
  return label.length > maximumLength ? `${label.slice(0, maximumLength - 1)}…` : label;
}

function edgePairKey(edge: GraphEdge): string {
  return [edge.sourceId, edge.targetId].sort().join('::');
}

function toCanvasEdges(edges: GraphEdge[]): CanvasEdge[] {
  const pairCounts = new Map<string, number>();
  for (const edge of edges) {
    const key = edgePairKey(edge);
    pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
  }

  const pairIndexes = new Map<string, number>();
  return edges.map((edge) => {
    const key = edgePairKey(edge);
    const parallelIndex = pairIndexes.get(key) ?? 0;
    pairIndexes.set(key, parallelIndex + 1);
    return {
      id: edge.id,
      raw: edge,
      source: edge.sourceId,
      target: edge.targetId,
      parallelIndex,
      parallelCount: pairCounts.get(key) ?? 1,
    };
  });
}

function isCanvasNode(value: string | CanvasNode): value is CanvasNode {
  return typeof value !== 'string';
}

function edgePath(edge: CanvasEdge): string {
  if (!isCanvasNode(edge.source) || !isCanvasNode(edge.target)) return '';
  const source = edge.source;
  const target = edge.target;
  const sourceX = source.x ?? 0;
  const sourceY = source.y ?? 0;
  const targetX = target.x ?? 0;
  const targetY = target.y ?? 0;

  if (source.id === target.id) {
    return `M ${sourceX + 12} ${sourceY - 10} C ${sourceX + 72} ${sourceY - 74}, ${sourceX + 74} ${sourceY + 72}, ${sourceX + 10} ${sourceY + 12}`;
  }

  if (edge.parallelCount === 1) return `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;

  const deltaX = targetX - sourceX;
  const deltaY = targetY - sourceY;
  const distance = Math.max(Math.hypot(deltaX, deltaY), 1);
  const centeredIndex = edge.parallelIndex - (edge.parallelCount - 1) / 2;
  const offset = centeredIndex * Math.min(42, 18 + edge.parallelCount * 3);
  const controlX = (sourceX + targetX) / 2 - (deltaY / distance) * offset;
  const controlY = (sourceY + targetY) / 2 + (deltaX / distance) * offset;
  return `M ${sourceX} ${sourceY} Q ${controlX} ${controlY} ${targetX} ${targetY}`;
}

function edgeLabelPoint(edge: CanvasEdge): { x: number; y: number } {
  if (!isCanvasNode(edge.source) || !isCanvasNode(edge.target)) return { x: 0, y: 0 };
  const sourceX = edge.source.x ?? 0;
  const sourceY = edge.source.y ?? 0;
  const targetX = edge.target.x ?? 0;
  const targetY = edge.target.y ?? 0;

  if (edge.source.id === edge.target.id) return { x: sourceX + 58, y: sourceY - 46 };
  if (edge.parallelCount === 1) return { x: (sourceX + targetX) / 2, y: (sourceY + targetY) / 2 };

  const deltaX = targetX - sourceX;
  const deltaY = targetY - sourceY;
  const distance = Math.max(Math.hypot(deltaX, deltaY), 1);
  const centeredIndex = edge.parallelIndex - (edge.parallelCount - 1) / 2;
  const offset = centeredIndex * Math.min(42, 18 + edge.parallelCount * 3);
  const controlX = (sourceX + targetX) / 2 - (deltaY / distance) * offset;
  const controlY = (sourceY + targetY) / 2 + (deltaX / distance) * offset;
  return {
    x: 0.25 * sourceX + 0.5 * controlX + 0.25 * targetX,
    y: 0.25 * sourceY + 0.5 * controlY + 0.25 * targetY,
  };
}

function initialPosition(index: number, count: number, width: number, height: number): StoredPosition {
  const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
  const radius = Math.max(100, Math.min(width, height) * 0.26 + Math.sqrt(count) * 8);
  return {
    x: width / 2 + Math.cos(angle) * radius,
    y: height / 2 + Math.sin(angle) * radius,
    fixed: false,
  };
}

export function ProjectGraphCanvas({
  nodes,
  edges,
  selected,
  onSelect,
  onClearSelection,
}: ProjectGraphCanvasProps) {
  const canvasId = useId().replaceAll(':', '');
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const simulationRef = useRef<d3.Simulation<CanvasNode, CanvasEdge> | null>(null);
  const positionsRef = useRef(new Map<string, StoredPosition>());
  const onSelectRef = useRef(onSelect);
  const onClearSelectionRef = useRef(onClearSelection);
  const [showEdgeLabels, setShowEdgeLabels] = useState(true);
  const [layoutVersion, setLayoutVersion] = useState(0);

  const graph = useMemo(() => ({ nodes, edges: toCanvasEdges(edges) }), [edges, nodes]);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onClearSelectionRef.current = onClearSelection;
  }, [onClearSelection, onSelect]);

  const zoomBy = useCallback((factor: number) => {
    if (!svgRef.current || !zoomRef.current) return;
    zoomRef.current.scaleBy(d3.select(svgRef.current), factor);
  }, []);

  const fitGraph = useCallback(() => {
    if (!svgRef.current || !zoomRef.current) return;
    const canvasNodes = [...positionsRef.current.values()];
    const width = svgRef.current.clientWidth || 720;
    const height = svgRef.current.clientHeight || 576;
    if (canvasNodes.length === 0) return;

    const minX = d3.min(canvasNodes, ({ x }) => x) ?? 0;
    const maxX = d3.max(canvasNodes, ({ x }) => x) ?? width;
    const minY = d3.min(canvasNodes, ({ y }) => y) ?? 0;
    const maxY = d3.max(canvasNodes, ({ y }) => y) ?? height;
    const graphWidth = Math.max(maxX - minX + 96, 1);
    const graphHeight = Math.max(maxY - minY + 96, 1);
    const scale = Math.max(0.25, Math.min(1.6, Math.min(width / graphWidth, height / graphHeight)));
    const translateX = width / 2 - ((minX + maxX) / 2) * scale;
    const translateY = height / 2 - ((minY + maxY) / 2) * scale;
    zoomRef.current.transform(
      d3.select(svgRef.current),
      d3.zoomIdentity.translate(translateX, translateY).scale(scale),
    );
  }, []);

  const resetLayout = useCallback(() => {
    positionsRef.current.clear();
    setLayoutVersion((current) => current + 1);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const svgElement = svgRef.current;
    if (!container || !svgElement || graph.nodes.length === 0) return undefined;

    let graphSimulation: d3.Simulation<CanvasNode, CanvasEdge> | null = null;
    const renderGraph = () => {
      graphSimulation?.stop();
      const width = Math.max(container.clientWidth, 720);
      const height = Math.max(container.clientHeight, 576);
      const canvasNodes: CanvasNode[] = graph.nodes.map((raw, index) => {
        const position = positionsRef.current.get(raw.id) ?? initialPosition(index, graph.nodes.length, width, height);
        return {
          id: raw.id,
          raw,
          x: position.x,
          y: position.y,
          fx: position.fixed ? position.x : undefined,
          fy: position.fixed ? position.y : undefined,
        };
      });
      const canvasEdges = graph.edges.map((edge) => ({ ...edge }));
      const svg = d3.select(svgElement)
        .attr('viewBox', `0 0 ${width} ${height}`)
        .attr('width', width)
        .attr('height', height);
      svg.selectAll('*').remove();

      const markerId = `graph-canvas-arrow-${canvasId}`;
      svg.append('defs')
        .append('marker')
        .attr('id', markerId)
        .attr('viewBox', '0 -5 10 10')
        .attr('refX', 24)
        .attr('refY', 0)
        .attr('markerWidth', 6)
        .attr('markerHeight', 6)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-5L10,0L0,5')
        .attr('fill', '#77908a');

      const graphGroup = svg.append('g').attr('class', 'graph-canvas__scene');
      const zoom = d3.zoom<SVGSVGElement, unknown>()
        .extent([[0, 0], [width, height]])
        .filter((event: MouseEvent | WheelEvent) => (
          event.view !== null
          && (!event.ctrlKey || event.type === 'wheel')
          && event.button === 0
        ))
        .scaleExtent([0.2, 3.5])
        .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
          graphGroup.attr('transform', event.transform.toString());
        });
      zoomRef.current = zoom;
      svg.call(zoom);

      const linkGroup = graphGroup.append('g').attr('class', 'graph-canvas__edges');
      const link = linkGroup.selectAll<SVGGElement, CanvasEdge>('g')
        .data(canvasEdges, ({ id }) => id)
        .join('g')
        .attr('class', (edge) => `graph-canvas__edge graph-canvas__edge--${edge.raw.changeStatus}`)
        .attr('data-edge-id', (edge) => edge.id)
        .attr('role', 'button')
        .attr('tabindex', 0)
        .attr('aria-label', (edge) => `Relasi ${edge.raw.label}`)
        .on('click', (event: MouseEvent, edge: CanvasEdge) => {
          event.stopPropagation();
          onSelectRef.current({ kind: 'edge', value: edge.raw });
        })
        .on('keydown', (event: KeyboardEvent, edge: CanvasEdge) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          onSelectRef.current({ kind: 'edge', value: edge.raw });
        });

      link.append('path')
        .attr('class', 'graph-canvas__edge-hit-area');
      link.append('path')
        .attr('class', 'graph-canvas__edge-line')
        .attr('marker-end', `url(#${markerId})`)
        .attr('stroke', (edge) => originStrokes[edge.raw.origin]);
      link.append('text')
        .attr('class', 'graph-canvas__edge-label')
        .attr('text-anchor', 'middle')
        .text((edge) => shortLabel(edge.raw.label, 30));

      const nodeGroup = graphGroup.append('g').attr('class', 'graph-canvas__nodes');
      const node = nodeGroup.selectAll<SVGGElement, CanvasNode>('g')
        .data(canvasNodes, ({ id }) => id)
        .join('g')
        .attr('class', (entry) => `graph-canvas__node graph-canvas__node--${entry.raw.changeStatus}`)
        .attr('data-node-id', (entry) => entry.id)
        .attr('role', 'button')
        .attr('tabindex', 0)
        .attr('aria-label', (entry) => `Node ${entry.raw.label}`)
        .on('click', (event: MouseEvent, entry: CanvasNode) => {
          if (event.defaultPrevented) return;
          event.stopPropagation();
          onSelectRef.current({ kind: 'node', value: entry.raw });
        })
        .on('keydown', (event: KeyboardEvent, entry: CanvasNode) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          onSelectRef.current({ kind: 'node', value: entry.raw });
        });

      node.append('circle')
        .attr('r', 18)
        .attr('fill', (entry) => nodeColor(entry.raw))
        .attr('stroke', (entry) => originStrokes[entry.raw.origin]);
      node.append('text')
        .attr('class', 'graph-canvas__node-type')
        .attr('text-anchor', 'middle')
        .attr('y', 3)
        .text((entry) => entry.raw.type.slice(0, 3).toLocaleUpperCase('id-ID'));
      node.append('text')
        .attr('class', 'graph-canvas__node-label')
        .attr('text-anchor', 'middle')
        .attr('y', 34)
        .text((entry) => shortLabel(entry.raw.label));

      graphSimulation = d3.forceSimulation<CanvasNode>(canvasNodes)
        .force('link', d3.forceLink<CanvasNode, CanvasEdge>(canvasEdges)
          .id((entry) => entry.id)
          .distance((entry) => 142 + Math.max(0, entry.parallelCount - 1) * 24)
          .strength(0.65))
        .force('charge', d3.forceManyBody().strength(-480))
        .force('center', d3.forceCenter(width / 2, height / 2))
        .force('collision', d3.forceCollide<CanvasNode>().radius(64).strength(0.82))
        .force('x', d3.forceX(width / 2).strength(0.035))
        .force('y', d3.forceY(height / 2).strength(0.035));
      simulationRef.current = graphSimulation;

      const drag = d3.drag<SVGGElement, CanvasNode>()
        .filter((event: MouseEvent) => event.view !== null && !event.ctrlKey && event.button === 0)
        .on('start', (event: d3.D3DragEvent<SVGGElement, CanvasNode, CanvasNode>, entry: CanvasNode) => {
          if (!event.active) graphSimulation?.alphaTarget(0.22).restart();
          entry.fx = entry.x;
          entry.fy = entry.y;
        })
        .on('drag', (event: d3.D3DragEvent<SVGGElement, CanvasNode, CanvasNode>, entry: CanvasNode) => {
          entry.fx = event.x;
          entry.fy = event.y;
          positionsRef.current.set(entry.id, { x: event.x, y: event.y, fixed: true });
        })
        .on('end', (event: d3.D3DragEvent<SVGGElement, CanvasNode, CanvasNode>) => {
          if (!event.active) graphSimulation?.alphaTarget(0);
        });
      node.call(drag);

      graphSimulation.on('tick', () => {
        // This is a viewport over an unbounded scene. In particular, never
        // clamp a pinned node to the SVG dimensions: users can pan the scene
        // and place a node outside the currently visible rectangle.
        link.selectAll<SVGPathElement, CanvasEdge>('.graph-canvas__edge-hit-area').attr('d', edgePath);
        link.selectAll<SVGPathElement, CanvasEdge>('.graph-canvas__edge-line').attr('d', edgePath);
        link.selectAll<SVGTextElement, CanvasEdge>('.graph-canvas__edge-label')
          .attr('x', (edge) => edgeLabelPoint(edge).x)
          .attr('y', (edge) => edgeLabelPoint(edge).y);
        node.attr('transform', (entry) => `translate(${entry.x ?? 0} ${entry.y ?? 0})`);
        canvasNodes.forEach((entry) => {
          positionsRef.current.set(entry.id, {
            x: entry.x ?? width / 2,
            y: entry.y ?? height / 2,
            fixed: entry.fx !== null && entry.fx !== undefined,
          });
        });
      });

      svg.on('click', () => onClearSelectionRef.current());
    };

    renderGraph();
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => renderGraph());
    resizeObserver?.observe(container);
    return () => {
      resizeObserver?.disconnect();
      graphSimulation?.stop();
      if (simulationRef.current === graphSimulation) simulationRef.current = null;
    };
  }, [canvasId, graph, layoutVersion]);

  useEffect(() => {
    const svgElement = svgRef.current;
    if (!svgElement) return;
    const svg = d3.select(svgElement);
    svg.selectAll('.graph-canvas__edge-label')
      .attr('display', showEdgeLabels ? null : 'none');
  }, [showEdgeLabels]);

  useEffect(() => {
    const svgElement = svgRef.current;
    if (!svgElement) return;
    const svg = d3.select(svgElement);
    const selectedNodeId = selected?.kind === 'node' ? selected.value.id : null;
    const selectedEdgeId = selected?.kind === 'edge' ? selected.value.id : null;
    const adjacentNodeIds = new Set<string>();
    if (selectedNodeId) {
      for (const edge of edges) {
        if (edge.sourceId === selectedNodeId) adjacentNodeIds.add(edge.targetId);
        if (edge.targetId === selectedNodeId) adjacentNodeIds.add(edge.sourceId);
      }
    }
    if (selectedEdgeId) {
      const edge = edges.find(({ id }) => id === selectedEdgeId);
      if (edge) {
        adjacentNodeIds.add(edge.sourceId);
        adjacentNodeIds.add(edge.targetId);
      }
    }
    const hasSelection = selected !== null;

    svg.selectAll<SVGGElement, unknown>('.graph-canvas__node')
      .classed('is-selected', function() {
        return this.getAttribute('data-node-id') === selectedNodeId;
      })
      .classed('is-neighbour', function() {
        const id = this.getAttribute('data-node-id');
        return id !== selectedNodeId && id !== null && adjacentNodeIds.has(id);
      })
      .classed('is-muted', function() {
        if (!hasSelection) return false;
        const id = this.getAttribute('data-node-id');
        return id !== selectedNodeId && (id === null || !adjacentNodeIds.has(id));
      });
    svg.selectAll<SVGGElement, unknown>('.graph-canvas__edge')
      .classed('is-selected', function() {
        return this.getAttribute('data-edge-id') === selectedEdgeId;
      })
      .classed('is-connected', function() {
        if (!selectedNodeId) return false;
        const edge = edges.find(({ id }) => id === this.getAttribute('data-edge-id'));
        return edge?.sourceId === selectedNodeId || edge?.targetId === selectedNodeId;
      })
      .classed('is-muted', function() {
        if (!hasSelection) return false;
        const edgeId = this.getAttribute('data-edge-id');
        if (edgeId === selectedEdgeId) return false;
        const edge = edges.find(({ id }) => id === edgeId);
        if (!edge) return true;
        if (selectedNodeId) return edge.sourceId !== selectedNodeId && edge.targetId !== selectedNodeId;
        return !adjacentNodeIds.has(edge.sourceId) || !adjacentNodeIds.has(edge.targetId);
      });
  }, [edges, selected]);

  if (nodes.length === 0) {
    return (
      <div className="graph-canvas graph-canvas--empty">
        <p>Tidak ada node yang cocok dengan filter aktif.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="graph-canvas" aria-label="Visualisasi graph proyek">
      <svg ref={svgRef} className="graph-canvas__surface" role="group" aria-labelledby={`project-graph-title-${canvasId}`}>
        <title id={`project-graph-title-${canvasId}`}>
          Canvas graph interaktif. Geser latar untuk berpindah, scroll untuk zoom, dan tarik node secara bebas untuk mengatur posisi.
        </title>
      </svg>
      <div className="graph-canvas__controls" aria-label="Kontrol canvas graph">
        <button type="button" onClick={() => zoomBy(1.25)} aria-label="Perbesar canvas">
          +
        </button>
        <button type="button" onClick={() => zoomBy(0.8)} aria-label="Perkecil canvas">
          −
        </button>
        <button type="button" onClick={fitGraph} aria-label="Pas-kan graph ke canvas">
          Fit
        </button>
        <button type="button" onClick={resetLayout} aria-label="Atur ulang posisi graph">
          Reset
        </button>
        <button
          type="button"
          className={showEdgeLabels ? 'is-active' : undefined}
          onClick={() => setShowEdgeLabels((current) => !current)}
          aria-pressed={showEdgeLabels}
          aria-label={showEdgeLabels ? 'Sembunyikan label relasi' : 'Tampilkan label relasi'}
        >
          Relasi
        </button>
      </div>
      <p className="graph-canvas__hint">Geser latar untuk pan · scroll untuk zoom · tarik node bebas · klik elemen untuk detail</p>
    </div>
  );
}
