import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  DatabaseZap,
  Filter,
  GitCompareArrows,
  Network,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { Button } from '../components/Button';
import { GraphDetailPanel } from '../components/GraphDetailPanel';
import { GraphReviewPanel } from '../components/GraphReviewPanel';
import {
  ProjectGraphCanvas,
  type GraphSelection,
} from '../components/ProjectGraphCanvas';
import { StatusBadge } from '../components/StatusBadge';
import type {
  FocusRegulation,
  GraphChangeSet,
  GraphChangeStatus,
  GraphOrigin,
  GraphReviewStatus,
  PolicyDelta,
  ProjectGraph,
  SourceComposition,
  SourceCompositionPart,
} from '../domain/models';

type FilterValue<T extends string> = 'all' | T;

interface GraphFilters {
  query: string;
  origin: FilterValue<GraphOrigin>;
  reviewStatus: FilterValue<GraphReviewStatus>;
  changeStatus: FilterValue<GraphChangeStatus>;
  nodeType: string;
  edgeType: string;
  jurisdiction: string;
  effectiveAt: string;
}

const initialFilters: GraphFilters = {
  query: '',
  origin: 'all',
  reviewStatus: 'all',
  changeStatus: 'all',
  nodeType: 'all',
  edgeType: 'all',
  jurisdiction: 'all',
  effectiveAt: '',
};

const originLabels: Record<GraphOrigin, string> = {
  baseline: 'Baseline',
  project_context: 'Project Context',
  focus_regulation: 'Focus Regulation',
  project_overlay: 'Project Overlay',
};

function includesQuery(values: Array<string | undefined>, query: string): boolean {
  if (!query) return true;
  return values.some((value) => value?.toLocaleLowerCase('id-ID').includes(query));
}

function isEffectiveOn(
  effectiveFrom: string | undefined,
  effectiveTo: string | undefined,
  effectiveAt: string,
): boolean {
  if (!effectiveAt) return true;
  return (!effectiveFrom || effectiveFrom <= effectiveAt) && (!effectiveTo || effectiveTo >= effectiveAt);
}

function compositionTone(status: SourceCompositionPart['status']) {
  if (status === 'ready') return 'success' as const;
  if (status === 'pending_review') return 'warning' as const;
  return 'danger' as const;
}

interface CompositionCardProps {
  title: string;
  part: SourceCompositionPart;
}

function CompositionCard({ title, part }: CompositionCardProps) {
  const sourceLabel = title === 'Baseline'
    ? 'context pack versioned'
    : `${part.documentCount} dokumen sumber`;
  return (
    <article className="graph-composition-card">
      <div>
        <small>{title}</small>
        <StatusBadge tone={compositionTone(part.status)}>{part.status.replace('_', ' ')}</StatusBadge>
      </div>
      <strong>{part.label}{part.version ? ` · v${part.version}` : ''}</strong>
      <span>{part.nodeCount} node · {part.edgeCount} edge · {sourceLabel}</span>
    </article>
  );
}

export function GraphPage() {
  const { projectId } = useParams();
  const { api, workspace, replaceWorkspace, showNotice } = useReguSim();
  const [graph, setGraph] = useState<ProjectGraph | null>(null);
  const [changeSets, setChangeSets] = useState<GraphChangeSet[]>([]);
  const [focusRegulations, setFocusRegulations] = useState<FocusRegulation[]>([]);
  const [policyDeltas, setPolicyDeltas] = useState<PolicyDelta[]>([]);
  const [filters, setFilters] = useState<GraphFilters>(initialFilters);
  const [selection, setSelection] = useState<GraphSelection | null>(null);
  const [neighbourhoodRoot, setNeighbourhoodRoot] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const loadGraph = useCallback(async (signal?: AbortSignal) => {
    if (!api || !projectId) return;
    setLoading(true);
    setLocalError(null);
    try {
      const [nextGraph, nextChangeSets, nextFocus, nextDeltas] = await Promise.all([
        api.getProjectGraph(projectId, signal),
        api.listGraphChangeSets(projectId, signal),
        api.listFocusRegulations(projectId, signal),
        api.listPolicyDeltas(projectId, signal),
      ]);
      if (signal?.aborted) return;
      const documentsById = new Map(
        (workspace?.documents ?? []).map((document) => [document.id, document] as const),
      );
      const hydratedFocus = nextFocus.map((focus) => {
        const document = documentsById.get(focus.documentId);
        return document
          ? {
              ...focus,
              title: document.title,
              version: document.version,
              effectiveDate: document.effectiveDate,
            }
          : focus;
      });
      setGraph({
        ...nextGraph,
        composition: {
          ...nextGraph.composition,
          projectContext: {
            ...nextGraph.composition.projectContext,
            documentCount: new Set(nextChangeSets.map(({ documentId }) => documentId)).size,
          },
          focusRegulation: {
            ...nextGraph.composition.focusRegulation,
            documentCount: new Set(nextFocus.map(({ documentId }) => documentId)).size,
          },
        },
      });
      setChangeSets(nextChangeSets);
      setFocusRegulations(hydratedFocus);
      setPolicyDeltas(nextDeltas);
    } catch (caught) {
      if (!signal?.aborted) setLocalError(humanizeApiError(caught));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [api, projectId, workspace?.documents]);

  useEffect(() => {
    const controller = new AbortController();
    void loadGraph(controller.signal);
    return () => controller.abort();
  }, [loadGraph]);

  const typeOptions = useMemo(() => ({
    nodes: [...new Set(graph?.nodes.map(({ type }) => type) ?? [])].sort(),
    edges: [...new Set(graph?.edges.map(({ type }) => type) ?? [])].sort(),
    jurisdictions: [...new Set([
      ...(graph?.nodes.map(({ jurisdiction }) => jurisdiction).filter(Boolean) ?? []),
      ...(graph?.edges.map(({ jurisdiction }) => jurisdiction).filter(Boolean) ?? []),
    ] as string[])].sort(),
  }), [graph]);

  const visibleGraph = useMemo(() => {
    if (!graph) return { nodes: [], edges: [], truncated: false };
    const query = filters.query.trim().toLocaleLowerCase('id-ID');
    const matchesShared = (element: ProjectGraph['nodes'][number] | ProjectGraph['edges'][number]) =>
      (filters.origin === 'all' || element.origin === filters.origin)
      && (filters.reviewStatus === 'all' || element.reviewStatus === filters.reviewStatus)
      && (filters.changeStatus === 'all' || element.changeStatus === filters.changeStatus)
      && (filters.jurisdiction === 'all' || element.jurisdiction === filters.jurisdiction)
      && isEffectiveOn(element.effectiveFrom, element.effectiveTo, filters.effectiveAt);

    const matchingEdges = graph.edges.filter((edge) =>
      matchesShared(edge)
      && (filters.edgeType === 'all' || edge.type === filters.edgeType)
      && includesQuery([edge.label, edge.type, edge.issuer, edge.jurisdiction], query),
    );
    const queryEdgeNodeIds = new Set(matchingEdges.flatMap(({ sourceId, targetId }) => [sourceId, targetId]));
    let matchingNodes = graph.nodes.filter((node) =>
      matchesShared(node)
      && (filters.nodeType === 'all' || node.type === filters.nodeType)
      && (includesQuery([node.label, node.type, node.issuer, node.jurisdiction], query)
        || (Boolean(query) && queryEdgeNodeIds.has(node.id))),
    );

    if (neighbourhoodRoot) {
      const connectedIds = new Set<string>([neighbourhoodRoot]);
      for (const edge of matchingEdges) {
        if (edge.sourceId === neighbourhoodRoot) connectedIds.add(edge.targetId);
        if (edge.targetId === neighbourhoodRoot) connectedIds.add(edge.sourceId);
      }
      matchingNodes = matchingNodes.filter(({ id }) => connectedIds.has(id));
    }

    const nodes = (Object.keys(originLabels) as GraphOrigin[]).flatMap((origin) =>
      matchingNodes.filter((node) => node.origin === origin).slice(0, 8),
    );
    const truncated = matchingNodes.length > nodes.length;
    const nodeIds = new Set(nodes.map(({ id }) => id));
    const edges = matchingEdges
      .filter(({ sourceId, targetId }) => nodeIds.has(sourceId) && nodeIds.has(targetId))
      .slice(0, 160);
    return { nodes, edges, truncated };
  }, [filters, graph, neighbourhoodRoot]);

  if (!workspace || !api || !projectId) return null;

  const activeBaseline = graph?.baselineBinding ?? workspace.baselineBinding;
  const lexicalStatus = activeBaseline?.retrievalStatus ?? 'building';
  const semanticStatus = activeBaseline?.embeddingModelDigest
    ? 'index tersedia'
    : 'dibangun saat model embedding tersedia';

  const reviewChangeSet = async (
    id: string,
    status: 'approved' | 'rejected',
    note?: string,
  ) => {
    setReviewing(true);
    setLocalError(null);
    try {
      await api.reviewGraphChangeSet(projectId, id, status, note);
      const [, nextWorkspace] = await Promise.all([loadGraph(), api.getWorkspace(projectId)]);
      replaceWorkspace(nextWorkspace);
      showNotice(status === 'approved' ? 'Context overlay disetujui.' : 'Usulan context ditolak.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setReviewing(false);
    }
  };

  const reviewPolicyDelta = async (
    id: string,
    status: 'approved' | 'rejected',
    note?: string,
  ) => {
    setReviewing(true);
    setLocalError(null);
    try {
      await api.reviewPolicyDelta(projectId, id, status, note);
      const [, nextWorkspace] = await Promise.all([loadGraph(), api.getWorkspace(projectId)]);
      replaceWorkspace(nextWorkspace);
      showNotice(status === 'approved' ? 'Policy delta disetujui untuk snapshot simulasi.' : 'Policy delta ditolak.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setReviewing(false);
    }
  };

  const composition: SourceComposition | null = graph?.composition ?? null;

  return (
    <div className="workflow-page workflow-page--graph">
      <header className="page-header">
        <div>
          <p className="eyebrow">01 · Baseline graph & provenance</p>
          <h1>Graph & sumber</h1>
          <p>
            Baseline graph versioned dan evidence index sudah terikat saat proyek dibuat. Tambahkan
            regulasi baru sebagai fokus tanpa mengunggah regulasi lama. Baseline bawaan hanya
            starter template ber-confidence rendah, bukan corpus regulasi resmi.
          </p>
        </div>
        <div className="page-header__actions">
          <Button
            variant="secondary"
            icon={<RefreshCw size={17} />}
            disabled={loading}
            onClick={() => void loadGraph()}
          >
            Muat ulang
          </Button>
          <Link className="button button--primary button--medium" to={`/projects/${projectId}/documents`}>
            Impor regulasi baru
          </Link>
        </div>
      </header>

      {localError && (
        <div className="inline-alert inline-alert--danger" role="alert">
          <AlertTriangle size={17} />
          <span>{localError}</span>
        </div>
      )}

      <section className="baseline-readiness" aria-label="Kesiapan baseline dan retrieval">
        <span className="baseline-readiness__icon"><DatabaseZap size={22} /></span>
        <div>
          <small>Baseline terikat</small>
          <strong>{graph?.baselineBinding?.packName ?? workspace.baselineBinding?.packName ?? 'Memuat context pack'}</strong>
          <span>
            v{graph?.baselineBinding?.version ?? workspace.baselineBinding?.version ?? '—'} ·
            {' '}{graph?.baselineBinding?.graphNodeCount ?? workspace.baselineBinding?.graphNodeCount ?? 0} node ·
            {' '}{graph?.baselineBinding?.graphEdgeCount ?? workspace.baselineBinding?.graphEdgeCount ?? 0} edge
          </span>
        </div>
        <div>
          <small>Evidence retrieval</small>
          <StatusBadge tone={lexicalStatus === 'ready' ? 'success' : 'warning'}>
            Lexical {lexicalStatus === 'ready' ? 'siap' : lexicalStatus.replace('_', ' ')} · semantic{' '}
            {semanticStatus}
          </StatusBadge>
          <code>{activeBaseline?.embeddingModelDigest ?? 'Embedding lokal belum terverifikasi'}</code>
        </div>
        <div>
          <small>Simulation snapshot</small>
          <StatusBadge tone={composition?.snapshotReady ? 'success' : 'warning'}>
            {composition?.snapshotReady ? 'Siap direproduksi' : 'Menunggu policy delta'}
          </StatusBadge>
          <code>{composition?.snapshotHash ?? 'Hash dibuat setelah review'}</code>
        </div>
      </section>

      {composition && (
        <section className="graph-composition" aria-label="Komposisi sumber graph">
          <CompositionCard title="Baseline" part={composition.baseline} />
          <CompositionCard title="Context tambahan" part={composition.projectContext} />
          <CompositionCard title="Regulasi fokus" part={composition.focusRegulation} />
          <CompositionCard title="Project overlay" part={composition.projectOverlay} />
        </section>
      )}

      <section className="graph-workbench">
        <div className="graph-toolbar">
          <label className="search-field graph-toolbar__search">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">Cari graph</span>
            <input
              value={filters.query}
              onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
              placeholder="Cari entity, relasi, issuer…"
            />
          </label>
          <label>
            <span>Asal</span>
            <select value={filters.origin} onChange={(event) => setFilters((current) => ({ ...current, origin: event.target.value as GraphFilters['origin'] }))}>
              <option value="all">Semua asal</option>
              {(Object.keys(originLabels) as GraphOrigin[]).map((origin) => <option key={origin} value={origin}>{originLabels[origin]}</option>)}
            </select>
          </label>
          <label>
            <span>Tipe node</span>
            <select value={filters.nodeType} onChange={(event) => setFilters((current) => ({ ...current, nodeType: event.target.value }))}>
              <option value="all">Semua node</option>
              {typeOptions.nodes.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <label>
            <span>Tipe edge</span>
            <select value={filters.edgeType} onChange={(event) => setFilters((current) => ({ ...current, edgeType: event.target.value }))}>
              <option value="all">Semua edge</option>
              {typeOptions.edges.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <details className="graph-more-filters">
            <summary><Filter size={15} /> Filter lanjutan</summary>
            <div>
              <label><span>Review</span><select value={filters.reviewStatus} onChange={(event) => setFilters((current) => ({ ...current, reviewStatus: event.target.value as GraphFilters['reviewStatus'] }))}><option value="all">Semua</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="unverified">Unverified</option></select></label>
              <label><span>Diff</span><select value={filters.changeStatus} onChange={(event) => setFilters((current) => ({ ...current, changeStatus: event.target.value as GraphFilters['changeStatus'] }))}><option value="all">Semua</option><option value="unchanged">Unchanged</option><option value="added">Added</option><option value="modified">Modified</option><option value="removed">Removed</option><option value="conflict">Conflict</option><option value="unverified">Unverified</option></select></label>
              <label><span>Yurisdiksi</span><select value={filters.jurisdiction} onChange={(event) => setFilters((current) => ({ ...current, jurisdiction: event.target.value }))}><option value="all">Semua</option>{typeOptions.jurisdictions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
              <label><span>Berlaku pada</span><input type="date" value={filters.effectiveAt} onChange={(event) => setFilters((current) => ({ ...current, effectiveAt: event.target.value }))} /></label>
              <Button size="small" variant="ghost" onClick={() => { setFilters(initialFilters); setNeighbourhoodRoot(null); }}>Reset filter</Button>
            </div>
          </details>
        </div>

        <div className="graph-workbench__body">
          <div className="graph-visual">
            <div className="graph-visual__meta">
              <span><Network size={15} /> {visibleGraph.nodes.length} node · {visibleGraph.edges.length} edge</span>
              {neighbourhoodRoot && (
                <button type="button" onClick={() => setNeighbourhoodRoot(null)}>
                  <GitCompareArrows size={14} /> Kembali ke overview
                </button>
              )}
              {visibleGraph.truncated && <small>Overview dibatasi 8 node per lapisan sumber. Gunakan search atau neighbourhood.</small>}
            </div>
            <ProjectGraphCanvas
              nodes={visibleGraph.nodes}
              edges={visibleGraph.edges}
              selected={selection}
              onSelect={setSelection}
            />
            <div className="graph-legend" aria-label="Legenda asal graph">
              {(Object.keys(originLabels) as GraphOrigin[]).map((origin) => (
                <span key={origin} className={`graph-legend__${origin}`}>{originLabels[origin]}</span>
              ))}
            </div>
          </div>
          <GraphDetailPanel
            selection={selection}
            nodes={graph?.nodes ?? []}
            onFocusNeighbourhood={setNeighbourhoodRoot}
          />
        </div>
      </section>

      <GraphReviewPanel
        changeSets={changeSets}
        focusRegulations={focusRegulations}
        policyDeltas={policyDeltas}
        busy={reviewing}
        onReviewChangeSet={reviewChangeSet}
        onReviewPolicyDelta={reviewPolicyDelta}
      />
    </div>
  );
}
