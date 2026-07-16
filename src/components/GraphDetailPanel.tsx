import { BookOpenCheck, Focus, GitBranch, Network } from 'lucide-react';
import type { GraphNode, GraphOrigin } from '../domain/models';
import { Button } from './Button';
import type { GraphSelection } from './ProjectGraphCanvas';
import { StatusBadge } from './StatusBadge';

interface GraphDetailPanelProps {
  selection: GraphSelection | null;
  nodes: GraphNode[];
  onFocusNeighbourhood: (nodeId: string) => void;
}

const originLabels: Record<GraphOrigin, string> = {
  baseline: 'Baseline',
  project_context: 'Project Context',
  focus_regulation: 'Focus Regulation',
  project_overlay: 'Project Overlay',
};

function changeTone(status: GraphSelection['value']['changeStatus']) {
  if (status === 'conflict' || status === 'removed') return 'danger' as const;
  if (status === 'added') return 'success' as const;
  if (status === 'modified' || status === 'unverified') return 'warning' as const;
  return 'neutral' as const;
}

export function GraphDetailPanel({ selection, nodes, onFocusNeighbourhood }: GraphDetailPanelProps) {
  if (!selection) {
    return (
      <aside className="graph-detail graph-detail--empty" aria-label="Detail graph">
        <Network size={26} aria-hidden="true" />
        <h2>Pilih elemen graph</h2>
        <p>
          Klik node atau relasi untuk memeriksa asal, confidence, versi, periode efektif, dan passage
          sumbernya.
        </p>
      </aside>
    );
  }

  const element = selection.value;
  const source = selection.kind === 'edge'
    ? nodes.find(({ id }) => id === selection.value.sourceId)?.label
    : undefined;
  const target = selection.kind === 'edge'
    ? nodes.find(({ id }) => id === selection.value.targetId)?.label
    : undefined;

  return (
    <aside className="graph-detail" aria-label={`Detail ${element.label}`}>
      <div className="graph-detail__header">
        <span className="graph-detail__icon" aria-hidden="true">
          {selection.kind === 'node' ? <Network size={20} /> : <GitBranch size={20} />}
        </span>
        <div>
          <p className="eyebrow">{selection.kind === 'node' ? 'Graph node' : 'Graph edge'}</p>
          <h2>{element.label}</h2>
        </div>
      </div>

      <div className="graph-detail__badges">
        <StatusBadge tone="info">{originLabels[element.origin]}</StatusBadge>
        <StatusBadge tone={changeTone(element.changeStatus)}>{element.changeStatus}</StatusBadge>
        <StatusBadge>{element.reviewStatus}</StatusBadge>
      </div>

      {selection.kind === 'edge' && (
        <div className="graph-detail__relation">
          <strong>{source ?? selection.value.sourceId}</strong>
          <span>{selection.value.label}</span>
          <strong>{target ?? selection.value.targetId}</strong>
        </div>
      )}

      <dl className="graph-detail__metadata">
        <div><dt>Tipe</dt><dd>{element.type}</dd></div>
        <div><dt>Jenis sumber</dt><dd>{element.provenanceSourceType ?? 'Tidak dicatat'}</dd></div>
        <div><dt>ID sumber</dt><dd><code>{element.provenanceSourceId ?? 'Tidak dicatat'}</code></dd></div>
        <div><dt>Confidence</dt><dd>{Math.round(element.confidence * 100)}%</dd></div>
        <div><dt>Issuer</dt><dd>{element.issuer ?? 'Tidak dicatat'}</dd></div>
        <div><dt>Yurisdiksi</dt><dd>{element.jurisdiction ?? 'Tidak dicatat'}</dd></div>
        <div><dt>Versi</dt><dd>{element.version ?? 'Tidak dicatat'}</dd></div>
        <div>
          <dt>Periode efektif</dt>
          <dd>{element.effectiveFrom ?? '—'} s.d. {element.effectiveTo ?? 'berlaku'}</dd>
        </div>
      </dl>

      {element.rationale && (
        <section className="graph-detail__rationale">
          <strong>Alasan / kewajiban</strong>
          <p>{element.rationale}</p>
        </section>
      )}

      {selection.kind === 'node' && (
        <Button
          size="small"
          variant="secondary"
          icon={<Focus size={15} />}
          onClick={() => onFocusNeighbourhood(selection.value.id)}
        >
          Fokus neighbourhood
        </Button>
      )}

      <section className="graph-detail__evidence">
        <div>
          <BookOpenCheck size={17} aria-hidden="true" />
          <strong>Passage sumber ({element.evidence.length})</strong>
        </div>
        {element.evidence.length > 0 ? element.evidence.map((evidence) => (
          <article key={`${evidence.documentId}:${evidence.passageId}`}>
            <small>{evidence.documentTitle} · {evidence.locator}</small>
            <blockquote>{evidence.quote}</blockquote>
            <code>{evidence.passageId}</code>
          </article>
        )) : (
          <p>
            Tidak ada passage langsung. Periksa jenis dan ID sumber; elemen template baseline bukan
            klaim substantif tentang regulasi tertentu.
          </p>
        )}
      </section>
    </aside>
  );
}
