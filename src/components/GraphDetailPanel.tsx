import { BookOpenCheck, Focus, GitBranch, Network } from 'lucide-react';
import type { GraphEdge, GraphNode, GraphOrigin } from '../domain/models';
import { Button } from './Button';
import type { GraphSelection } from './ProjectGraphCanvas';
import { StatusBadge } from './StatusBadge';

interface GraphDetailPanelProps {
  selection: GraphSelection | null;
  nodes: GraphNode[];
  edges: GraphEdge[];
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

export function GraphDetailPanel({ selection, nodes, edges, onFocusNeighbourhood }: GraphDetailPanelProps) {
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
  const description = describeGraphElement(selection, source, target);
  const connectionCount = selection.kind === 'node'
    ? edges.filter(({ sourceId, targetId }) => sourceId === selection.value.id || targetId === selection.value.id).length
    : 0;

  return (
    <aside className="graph-detail" aria-label={`Detail ${element.label}`}>
      <div className="graph-detail__header">
        <span className="graph-detail__icon" aria-hidden="true">
          {selection.kind === 'node' ? <Network size={20} /> : <GitBranch size={20} />}
        </span>
        <div>
          <p className="eyebrow">{selection.kind === 'node' ? 'Detail entitas / node' : 'Detail hubungan'}</p>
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

      <section className="graph-detail__identity">
        <small>{selection.kind === 'node' ? 'Node ini adalah' : 'Hubungan ini menjelaskan'}</small>
        <strong>{description.title}</strong>
        <p>{description.summary}</p>
        {selection.kind === 'node' && <span>{connectionCount} hubungan terlihat pada graph saat ini</span>}
      </section>

      <dl className="graph-detail__metadata">
        <div><dt>Tipe teknis</dt><dd>{element.type}</dd></div>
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

function describeGraphElement(
  selection: GraphSelection,
  source: string | undefined,
  target: string | undefined,
): { title: string; summary: string } {
  if (selection.kind === 'edge') {
    return {
      title: relationshipLabel(selection.value.type),
      summary: `${source ?? 'Entitas sumber'} ${relationshipSentence(selection.value.type)} ${target ?? 'entitas tujuan'}.`,
    };
  }
  const kind = selection.value.type.toLocaleLowerCase('id-ID');
  if (kind === 'entity') {
    return {
      title: entityRole(selection.value.label),
      summary: `${selection.value.label} ditampilkan sebagai aktor/institusi dalam ekosistem regulasi. Aturan dan evidence terkait tersedia di bawah, bukan sebagai node utama.`,
    };
  }
  if (kind === 'obligation') {
    return { title: 'Kewajiban regulasi', summary: 'Node ini mewakili tindakan atau kepatuhan yang diwajibkan; pihak yang memikulnya ditelusuri melalui relasi graph.' };
  }
  if (kind === 'concept') {
    return { title: 'Konsep atau konteks regulasi', summary: 'Node ini memberi konteks istilah, dokumen, atau konsep yang mendukung relasi antarentitas.' };
  }
  return { title: 'Elemen graph', summary: 'Elemen ini membantu menelusuri hubungan, provenance, dan evidence dalam snapshot proyek.' };
}

function entityRole(label: string): string {
  const normalized = label.toLocaleLowerCase('id-ID');
  if (/otoritas jasa keuangan|bank indonesia|ppatk|lembaga penjamin simpanan|kementerian/.test(normalized)) return 'Institusi publik / otoritas';
  if (/bank|asuransi|dana pensiun|penyedia jasa|pse|penyelenggara|bursa/.test(normalized)) return 'Pelaku atau penyelenggara teregulasi';
  if (/konsumen|masyarakat/.test(normalized)) return 'Kelompok terdampak';
  return 'Entitas dalam ekosistem regulasi';
}

function relationshipLabel(type: string): string {
  const labels: Record<string, string> = {
    regulates: 'Hubungan pengaturan', supervises: 'Hubungan pengawasan', must_report_to: 'Jalur pelaporan', reports_to: 'Jalur pelaporan', shares_data_with: 'Jalur pertukaran data', depends_on: 'Hubungan ketergantungan', delegated_authority: 'Delegasi kewenangan',
  };
  return labels[type] ?? type.replaceAll('_', ' ');
}

function relationshipSentence(type: string): string {
  const sentences: Record<string, string> = {
    regulates: 'mengatur', supervises: 'mengawasi', must_report_to: 'wajib melapor kepada', reports_to: 'melapor kepada', shares_data_with: 'berbagi data dengan', depends_on: 'bergantung pada', delegated_authority: 'mendelegasikan kewenangan kepada',
  };
  return sentences[type] ?? 'terhubung dengan';
}
