import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Network,
  ShieldQuestion,
} from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useReguSim } from '../app/useReguSim';
import { StatusBadge } from '../components/StatusBadge';
import { formatPercent } from '../domain/labels';
import { isLikelyEntityActorLabel } from '../domain/entityProjection';
import type {
  RegulatoryConflictCandidateView,
  RegulatoryImpactClassification,
  RegulatoryRuleAtomView,
  StanceProbabilities,
} from '../domain/models';

const classificationLabels: Record<RegulatoryImpactClassification, string> = {
  aligned: 'Selaras',
  additive: 'Kewajiban tambahan',
  overlap: 'Area koordinasi',
  conflict: 'Perlu harmonisasi',
  needs_harmonization: 'Perlu harmonisasi',
  insufficient_evidence: 'Evidence terbatas',
};

const classificationTones: Record<RegulatoryImpactClassification, 'success' | 'info' | 'warning' | 'danger' | 'neutral'> = {
  aligned: 'success', additive: 'info', overlap: 'warning', conflict: 'danger', needs_harmonization: 'warning', insufficient_evidence: 'neutral',
};

const stanceLabels = {
  supportive: 'Cenderung mendukung', neutral: 'Cenderung netral', concerned: 'Memerlukan perhatian', resistant: 'Potensi keberatan', not_modeled: 'Belum dimodelkan',
} as const;

const roleLabels: Record<string, string> = {
  regulator: 'pembuat/penerbit aturan', supervisor: 'otoritas pengawas', implementer: 'pelaksana', regulated_entity: 'entitas teregulasi', intermediary: 'perantara', dependency_provider: 'penyedia ketergantungan', affected_group: 'pihak terdampak',
};

const conflictPatternLabels: Record<RegulatoryConflictCandidateView['patternId'], string> = {
  obligation_vs_prohibition: 'Kewajiban berhadapan dengan larangan',
  incompatible_obligations: 'Kewajiban sulit dijalankan bersamaan',
  authority_overlap: 'Kewenangan antarotoritas beririsan',
  definition_inconsistency: 'Definisi perlu diselaraskan',
  reporting_duplication_or_inconsistency: 'Potensi duplikasi pelaporan',
  deadline_incompatibility: 'Tenggat pelaporan berbeda',
  scope_overlap: 'Ruang lingkup aturan beririsan',
  implementation_dependency_gap: 'Prasyarat implementasi belum selaras',
};

export function ImpactResponsePage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { workspace } = useReguSim();
  const impactMap = workspace?.results?.impactMap;
  const assessments = useMemo(
    () => [...(impactMap?.stakeholders ?? [])]
      .filter(({ stakeholderName }) => isLikelyEntityActorLabel(stakeholderName))
      .sort((left, right) => (right.modeledRisk ?? -1) - (left.modeledRisk ?? -1) || right.confidence - left.confidence),
    [impactMap?.stakeholders],
  );
  const [selectedStakeholderId, setSelectedStakeholderId] = useState<string | null>(searchParams.get('entity'));

  useEffect(() => {
    const requested = searchParams.get('entity');
    if (requested && assessments.some(({ stakeholderId }) => stakeholderId === requested)) {
      setSelectedStakeholderId(requested);
      return;
    }
    if (!selectedStakeholderId && assessments[0]) setSelectedStakeholderId(assessments[0].stakeholderId);
  }, [assessments, searchParams, selectedStakeholderId]);

  if (!projectId || !workspace) return null;
  if (!workspace.results || !impactMap) {
    return <div className="workflow-page"><header className="page-header"><div><p className="eyebrow">Dampak per entitas</p><h1>Respons entitas belum tersedia</h1><p>Bagian ini terisi setelah Quick Simulation selesai.</p></div></header><div className="empty-state empty-state--page"><Network size={28} /><h2>Belum ada hasil simulasi</h2><Link className="button button--primary button--medium" to={`/projects/${projectId}/quick`}>Buka Quick Simulation</Link></div></div>;
  }

  const selected = assessments.find(({ stakeholderId }) => stakeholderId === selectedStakeholderId) ?? assessments[0] ?? null;
  const stakeholder = workspace.stakeholders.find(({ id }) => id === selected?.stakeholderId);
  const reaction = workspace.results.reactions.find(({ stakeholderId }) => stakeholderId === selected?.stakeholderId);
  const primaryReason = selected?.reasoningFactors?.[0] ?? reaction?.reasoningFactors?.[0] ?? null;
  const atomById = new Map(impactMap.atoms.map((atom) => [atom.id, atom]));
  const selectedAtoms = selected ? [...selected.affectedByFocusAtomIds, ...selected.relevantBaselineAtomIds].flatMap((id) => {
    const atom = atomById.get(id);
    return atom ? [atom] : [];
  }) : [];
  const selectedCandidates = impactMap.conflictCandidates.filter((candidate) => selected?.conflictCandidateIds.includes(candidate.id));
  const candidateGroups = groupConflictCandidates(selectedCandidates);
  const connected = workspace.relationships.filter((relation) => relation.sourceId === selected?.stakeholderId || relation.targetId === selected?.stakeholderId).map((relation) => {
    const counterpartId = relation.sourceId === selected?.stakeholderId ? relation.targetId : relation.sourceId;
    return { ...relation, counterpart: workspace.stakeholders.find(({ id }) => id === counterpartId)?.name ?? 'Entitas terkait' };
  });

  const selectEntity = (stakeholderId: string) => {
    setSelectedStakeholderId(stakeholderId);
    setSearchParams({ entity: stakeholderId });
  };

  return (
    <div className="workflow-page workflow-page--wide entity-impact-page">
      <header className="page-header"><div><p className="eyebrow">Dampak per entitas</p><h1>Siapa yang terdampak, dan kenapa?</h1><p>Pilih entitas untuk melihat perannya, dampak yang dimodelkan, alasan pemetaan, serta tindakan review berikutnya.</p></div><StatusBadge tone="info">{assessments.length} entitas</StatusBadge></header>
      <div className="impact-boundary-note" role="note"><ShieldQuestion size={19} /><div><strong>Bahasa yang digunakan</strong><p>“Respons” di sini adalah posisi yang dimodelkan dari aturan, relasi, dan Monte Carlo—bukan tanggapan resmi atau pernyataan resmi lembaga.</p></div></div>

      <section className="entity-impact-layout">
        <aside className="entity-impact-list" aria-label="Daftar entitas terdampak"><div><Building2 size={17} /><span><strong>Entitas terkait</strong><small>Pilih untuk membaca alasan sikap model</small></span></div>{assessments.map((assessment) => <button type="button" key={assessment.stakeholderId} className={assessment.stakeholderId === selected?.stakeholderId ? 'is-active' : ''} onClick={() => selectEntity(assessment.stakeholderId)}><span>{initials(assessment.stakeholderName)}</span><div><strong>{assessment.stakeholderName}</strong><small>{stanceLabels[assessment.stance]}</small><em>{assessment.reasoningFactors?.[0]?.summary ?? assessment.explanation[0] ?? 'Alasan belum tersedia'}</em></div><ChevronRight size={15} /></button>)}</aside>

        {selected && <main className="entity-impact-detail">
          <header className="entity-impact-detail__header"><div><p className="eyebrow">Posisi yang dimodelkan</p><h2>{selected.stakeholderName}</h2><p>Alasan di bawah menghubungkan hasil simulasi dengan aturan yang menjadi dasar perbandingan.</p></div><StatusBadge tone={classificationTones[selected.classification]}>{classificationLabels[selected.classification]}</StatusBadge></header>

          <section className={`entity-reason-hero entity-reason-hero--${primaryReason?.effect ?? 'neutral'}`}>
            <div className="entity-reason-hero__lead">
              <span>{primaryReason?.effect === 'supports' ? <CheckCircle2 size={22} /> : <AlertOctagon size={22} />}</span>
              <div><small>Kenapa model memberi posisi ini?</small><h3>{primaryReason?.summary ?? selected.explanation[0] ?? 'Alasan spesifik belum tersedia pada snapshot ini.'}</h3><p>Confidence alasan {formatPercent(primaryReason?.confidence ?? selected.confidence)} · tetap memerlukan pemeriksaan manusia.</p></div>
            </div>
            {primaryReason && (primaryReason.focusRule || primaryReason.baselineRule) && <div className="entity-rule-comparison">
              <article><small>Aturan baru / fokus</small><strong>{primaryReason.focusRule ?? 'Tidak ada aturan fokus terhubung'}</strong></article>
              <ArrowRight size={20} />
              <article><small>Aturan entitas / baseline</small><strong>{primaryReason.baselineRule ?? 'Belum ada padanan langsung pada baseline'}</strong></article>
            </div>}
            <div className="entity-reason-hero__actions"><a className="button button--secondary button--small" href="#entity-evidence">Periksa evidence</a><Link className="button button--ghost button--small" to={`/projects/${projectId}/graph`}>Lihat hubungan graph</Link></div>
          </section>

          <section className="entity-identity" aria-label="Identitas dan peran entitas"><article><small>Entitas ini berperan sebagai</small><strong>{stakeholder?.roles.map((role) => roleLabels[role] ?? role).join(' · ') || stakeholder?.type || 'entitas terkait'}</strong></article><article><small>Sektor / yurisdiksi</small><strong>{[stakeholder?.sector, stakeholder?.jurisdiction].filter(Boolean).join(' · ') || 'Indonesia'}</strong></article><article><small>Dasar keterkaitan</small><strong>{selected.affectedByFocusAtomIds.length > 0 ? 'kewajiban regulasi fokus' : 'relasi baseline'}</strong></article></section>

          <section className="entity-response-summary"><article><small>Posisi simulasi</small><strong>{stanceLabels[selected.stance]}</strong><p>{selected.stanceProbabilities ? `Kemungkinan tertinggi: ${formatPercent(highestStanceProbability(selected.stanceProbabilities))}.` : 'Entitas belum masuk ke batch Monte Carlo.'}</p></article><article><small>Risiko implementasi</small><strong>{nullablePercent(selected.modeledRisk)}</strong><p>Semakin tinggi, semakin besar hambatan yang dimodelkan.</p></article><article><small>Kesiapan model</small><strong>{nullablePercent(selected.modeledReadiness)}</strong><p>Indikator kesiapan dalam skenario ini.</p></article></section>

          <section className="entity-next-actions"><div><CircleHelp size={18} /><div><h3>Apa yang perlu dilakukan berikutnya?</h3><p>Prioritas review untuk memeriksa hasil model sebelum dipakai.</p></div></div><ol>{(reaction?.likelyActions.length ? reaction.likelyActions : selected.explanation).slice(0, 3).map((action, index) => <li key={action}><span>{index + 1}</span>{action}</li>)}</ol></section>

          <section className="entity-relationship-summary"><div><Network size={18} /><div><h3>Hubungan yang relevan</h3><p>Relasi inilah yang membantu ReguSim memilih entitas secara otomatis.</p></div></div>{connected.length > 0 ? <ul>{connected.slice(0, 6).map((relation) => <li key={relation.id}><strong>{relation.type.replaceAll('_', ' ')}</strong><span>{relation.counterpart}</span></li>)}</ul> : <p>Belum ada relasi proyek yang dimaterialisasi untuk entitas ini.</p>}</section>

          <details id="entity-evidence" className="entity-evidence-details" open>
            <summary><BookOpen size={17} /> Dasar aturan dan evidence</summary>
            <div className="entity-evidence-details__content">
              <section className="entity-evidence-details__rules">
                <h3>Aturan yang relevan ({selectedAtoms.length})</h3>
                {selectedAtoms.length > 0 ? <div className="entity-rule-list">{selectedAtoms.slice(0, 8).map((atom) => <RuleRow key={atom.id} atom={atom} />)}</div> : <p>Tidak ada atom aturan terhubung langsung.</p>}
              </section>
              <section className="entity-coordination-section">
                <h3>Area koordinasi untuk review ({candidateGroups.length} isu)</h3>
                {candidateGroups.length > 0 ? candidateGroups.map((group) => <CoordinationGroup key={group.patternId} group={group} atomById={atomById} />) : <p>Tidak ada kandidat overlap atau konflik pada evidence terpilih.</p>}
              </section>
              <section className="entity-evidence-details__passages">
                <h3>Evidence passage ({selected.evidence.length})</h3>
                {selected.evidence.length > 0 ? selected.evidence.slice(0, 5).map((anchor) => <blockquote key={anchor.passageId}><strong>{evidenceLabel(anchor)}</strong><span>{anchor.quote}</span></blockquote>) : <p>Anchor evidence belum tersedia di result ini.</p>}
              </section>
            </div>
          </details>
        </main>}
      </section>
    </div>
  );
}

function RuleRow({ atom }: { atom: RegulatoryRuleAtomView }) {
  return <article><div><StatusBadge tone={atom.source === 'focus_regulation' ? 'info' : 'neutral'}>{atom.source === 'focus_regulation' ? 'Regulasi fokus' : 'Baseline'}</StatusBadge><small>{atom.deadline ?? 'Tanpa tenggat terambil'}</small></div><strong>{atom.action}</strong><p>{atom.subject.label ?? 'Aktor perlu review'}{atom.object ? ` · ${atom.object}` : ''}</p></article>;
}

interface ConflictCandidateGroup {
  patternId: RegulatoryConflictCandidateView['patternId'];
  candidates: RegulatoryConflictCandidateView[];
}

function groupConflictCandidates(candidates: RegulatoryConflictCandidateView[]): ConflictCandidateGroup[] {
  const uniqueCandidates = new Map<string, RegulatoryConflictCandidateView>();
  for (const candidate of candidates) {
    const pairKey = `${candidate.patternId}:${[...candidate.focusAtomIds].sort().join(',')}:${[...candidate.baselineAtomIds].sort().join(',')}`;
    const current = uniqueCandidates.get(pairKey);
    if (!current || candidate.confidence > current.confidence) uniqueCandidates.set(pairKey, candidate);
  }
  const groups = new Map<RegulatoryConflictCandidateView['patternId'], RegulatoryConflictCandidateView[]>();
  for (const candidate of uniqueCandidates.values()) {
    groups.set(candidate.patternId, [...(groups.get(candidate.patternId) ?? []), candidate]);
  }
  return [...groups.entries()]
    .map(([patternId, groupedCandidates]) => ({
      patternId,
      candidates: groupedCandidates.sort((left, right) => right.confidence - left.confidence),
    }))
    .sort((left, right) => Math.max(...right.candidates.map(({ confidence }) => confidence)) - Math.max(...left.candidates.map(({ confidence }) => confidence)));
}

function CoordinationGroup({ group, atomById }: { group: ConflictCandidateGroup; atomById: Map<string, RegulatoryRuleAtomView> }) {
  const representative = group.candidates[0]!;
  const minimumConfidence = Math.min(...group.candidates.map(({ confidence }) => confidence));
  const maximumConfidence = Math.max(...group.candidates.map(({ confidence }) => confidence));
  const confidenceLabel = minimumConfidence === maximumConfidence
    ? formatPercent(maximumConfidence)
    : `${formatPercent(minimumConfidence)}-${formatPercent(maximumConfidence)}`;

  return (
    <article className="entity-conflict-group">
      <header>
        <StatusBadge tone={classificationTones[representative.classification]}>{conflictPatternLabels[group.patternId]}</StatusBadge>
        <small>{group.candidates.length} pasangan aturan</small>
      </header>
      <p>{representative.rationale}</p>
      <div className="entity-rule-pairs">
        {group.candidates.map((candidate, index) => {
          const focusAtom = candidate.focusAtomIds.map((id) => atomById.get(id)).find(Boolean);
          const baselineAtom = candidate.baselineAtomIds.map((id) => atomById.get(id)).find(Boolean);
          return (
            <div className="entity-rule-pair" key={candidate.id}>
              <span>{index + 1}</span>
              <article><small>Aturan baru / fokus</small><strong>{focusAtom ? describeRule(focusAtom) : 'Aturan fokus perlu diperiksa di evidence.'}</strong></article>
              <ArrowRight size={17} />
              <article><small>Aturan baseline pembanding</small><strong>{baselineAtom ? describeRule(baselineAtom) : 'Padanan baseline perlu diperiksa di evidence.'}</strong></article>
              <footer>{candidate.evidenceIds.length} evidence terhubung · confidence {formatPercent(candidate.confidence)}</footer>
            </div>
          );
        })}
      </div>
      <small>Confidence gabungan {confidenceLabel}. Ini adalah kandidat untuk review, bukan kesimpulan konflik hukum.</small>
    </article>
  );
}

function describeRule(atom: RegulatoryRuleAtomView): string {
  return [
    atom.subject.label ?? 'Aktor belum teridentifikasi',
    atom.action,
    atom.object,
    atom.deadline ? `tenggat ${atom.deadline}` : null,
  ].filter(Boolean).join(' - ');
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase('id-ID') ?? '').join('');
}

function nullablePercent(value: number | null): string {
  return value === null ? 'Belum dihitung' : formatPercent(value);
}

function highestStanceProbability(value: StanceProbabilities): number {
  return Math.max(value.supportive, value.neutral, value.concerned, value.resistant);
}

function evidenceLabel(anchor: { documentTitle?: string; documentId: string; section?: string; page?: number; paragraph?: number }): string {
  const location = [anchor.section, anchor.page ? `hal. ${anchor.page}` : undefined, anchor.paragraph ? `paragraf ${anchor.paragraph}` : undefined].filter(Boolean).join(' · ');
  return [anchor.documentTitle ?? anchor.documentId, location].filter(Boolean).join(' · ');
}
