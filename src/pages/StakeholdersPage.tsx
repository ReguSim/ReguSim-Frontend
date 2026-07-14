import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CircleHelp,
  Link2,
  Network,
  PencilLine,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { Button } from '../components/Button';
import { AssignmentEditorPanel } from '../components/AssignmentEditorPanel';
import { AssumptionEditorPanel } from '../components/AssumptionEditorPanel';
import { RelationshipEditorPanel } from '../components/RelationshipEditorPanel';
import { StakeholderEditorPanel } from '../components/StakeholderEditorPanel';
import { StatusBadge } from '../components/StatusBadge';
import { distributionCenter, distributionSummary } from '../domain/distributions';
import { withCanonicalStakeholderAttributes } from '../domain/factorCatalog';
import { formatPercent, provenanceLabels } from '../domain/labels';
import type {
  AssignmentRecord,
  AssumptionEntry,
  Relationship,
  StakeholderCard,
} from '../domain/models';

const relationLabels: Record<Relationship['type'], string> = {
  regulates: 'mengatur',
  supervises: 'mengawasi',
  depends_on: 'bergantung pada',
  supplies: 'menyediakan kepada',
  reports_to: 'melapor kepada',
  represents: 'mewakili',
  affects: 'memengaruhi',
  competes_with: 'bersaing dengan',
  shares_infrastructure_with: 'berbagi infrastruktur dengan',
  receives_service_from: 'menerima layanan dari',
};

const roleLabels: Record<StakeholderCard['roles'][number], string> = {
  regulator: 'Regulator',
  supervisor: 'Pengawas',
  implementer: 'Pelaksana',
  regulated_entity: 'Pihak wajib patuh',
  intermediary: 'Intermediary',
  dependency_provider: 'Penyedia dependency',
  affected_group: 'Kelompok terdampak',
};

export function StakeholdersPage() {
  const { api, workspace, replaceWorkspace, showNotice } = useReguSim();
  const [selectedId, setSelectedId] = useState<string | null>(
    workspace?.stakeholders[0]?.id ?? null,
  );
  const [query, setQuery] = useState('');
  const [editingStakeholder, setEditingStakeholder] = useState<StakeholderCard | null>(null);
  const [stakeholderEditorMode, setStakeholderEditorMode] = useState<'create' | 'edit'>('edit');
  const [editingRelationship, setEditingRelationship] = useState<Relationship | null>(null);
  const [relationshipEditorMode, setRelationshipEditorMode] = useState<'create' | 'edit'>('edit');
  const [editingAssignment, setEditingAssignment] = useState<AssignmentRecord | null>(null);
  const [showAssumptionEditor, setShowAssumptionEditor] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const stakeholders = useMemo(() => workspace?.stakeholders ?? [], [workspace?.stakeholders]);
  const selected = stakeholders.find(({ id }) => id === selectedId) ?? stakeholders[0] ?? null;
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('id-ID');
    return stakeholders.filter((stakeholder) =>
      `${stakeholder.name} ${stakeholder.sector} ${stakeholder.roles.join(' ')}`
        .toLocaleLowerCase('id-ID')
        .includes(normalized),
    );
  }, [query, stakeholders]);

  if (!api || !workspace) return null;

  const unknownAttributes = stakeholders.reduce(
    (count, stakeholder) =>
      count + stakeholder.attributes.filter(({ distribution }) => distribution === null).length,
    0,
  );
  const evidenceAverage =
    stakeholders.length === 0
      ? 0
      : stakeholders.reduce((sum, stakeholder) => sum + stakeholder.evidenceCoverage, 0) /
        stakeholders.length;
  const relatedEdges = selected
    ? workspace.relationships.filter(
        ({ sourceId, targetId }) => sourceId === selected.id || targetId === selected.id,
      )
    : [];
  const selectedAssignments = selected
    ? workspace.assignments.filter(({ stakeholderId }) => stakeholderId === selected.id)
    : [];

  const beginStakeholderCreate = () => {
    setStakeholderEditorMode('create');
    setEditingStakeholder({
      id: globalThis.crypto.randomUUID(),
      name: '',
      aliases: [],
      type: 'institution',
      sector: '',
      jurisdiction: 'Indonesia',
      roles: ['affected_group'],
      obligationIds: [],
      initialStance: 'unclear',
      evidenceCoverage: 0,
      version: 0,
      attributes: withCanonicalStakeholderAttributes([]),
      provenance: {
        kind: 'analyst',
        evidenceIds: [],
        note: 'Ditambahkan analis tanpa klaim evidence.',
        confidence: 0.5,
      },
    });
  };

  const beginRelationshipCreate = () => {
    if (stakeholders.length < 2) return;
    setRelationshipEditorMode('create');
    setEditingRelationship({
      id: globalThis.crypto.randomUUID(),
      sourceId: stakeholders[0]!.id,
      targetId: stakeholders[1]!.id,
      type: 'depends_on',
      strength: { type: 'uniform', min: 0.3, max: 0.7 },
      confidence: 0.5,
      provenance: 'analyst',
      evidenceIds: [],
      bidirectional: false,
      version: 0,
    });
  };

  const saveStakeholder = async (stakeholder: StakeholderCard) => {
    setBusy(true);
    setLocalError(null);
    try {
      replaceWorkspace(
        await (stakeholderEditorMode === 'create'
          ? api.createStakeholder(workspace.project.id, stakeholder)
          : api.updateStakeholder(workspace.project.id, stakeholder)),
      );
      setEditingStakeholder(null);
      showNotice(
        stakeholderEditorMode === 'create'
          ? 'Stakeholder analyst-provided ditambahkan.'
          : 'Kartu stakeholder disimpan sebagai versi baru.',
      );
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const saveRelationship = async (relationship: Relationship) => {
    setBusy(true);
    setLocalError(null);
    try {
      replaceWorkspace(
        await (relationshipEditorMode === 'create'
          ? api.createRelationship(workspace.project.id, relationship)
          : api.updateRelationship(workspace.project.id, relationship)),
      );
      setEditingRelationship(null);
      showNotice(
        relationshipEditorMode === 'create'
          ? 'Relasi analyst-provided ditambahkan.'
          : 'Relasi diperbarui dan evidence snapshot kembali draft.',
      );
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const saveAssumption = async (assumption: AssumptionEntry) => {
    setBusy(true);
    setLocalError(null);
    try {
      replaceWorkspace(await api.createAssumption(workspace.project.id, assumption));
      setShowAssumptionEditor(false);
      showNotice('Asumsi ditambahkan dengan rationale dan provenance analis.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const saveAssignment = async (assignment: AssignmentRecord) => {
    setBusy(true);
    setLocalError(null);
    try {
      replaceWorkspace(await api.updateAssignment(workspace.project.id, assignment));
      setEditingAssignment(null);
      showNotice('Assignment diperbarui sebagai input analis.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workflow-page workflow-page--wide">
      <header className="page-header">
        <div>
          <p className="eyebrow">03 · Structured stakeholder model</p>
          <h1>Stakeholder & relasi</h1>
          <p>
            Periksa kewajiban, kapasitas, beban, pengaruh, dan dependency sebagai data
            terstruktur—bukan persona bebas.
          </p>
        </div>
        <div className="page-header__actions">
          <Button variant="secondary" icon={<Plus size={17} />} onClick={beginStakeholderCreate}>
            Tambah stakeholder
          </Button>
          <Button
            variant="secondary"
            icon={<Link2 size={17} />}
            disabled={stakeholders.length < 2}
            onClick={beginRelationshipCreate}
          >
            Tambah relasi
          </Button>
          {selected && (
            <Button
              variant="primary"
              icon={<PencilLine size={17} />}
              onClick={() => {
                setStakeholderEditorMode('edit');
                setEditingStakeholder(selected);
              }}
            >
              Edit stakeholder
            </Button>
          )}
        </div>
      </header>

      {localError && (
        <div className="inline-alert inline-alert--danger" role="alert">
          <AlertTriangle size={17} />
          <span>{localError}</span>
        </div>
      )}

      <section className="compact-stats">
        <article>
          <span className="compact-stats__icon">
            <Users size={18} />
          </span>
          <div>
            <small>Stakeholder aktif</small>
            <strong>{stakeholders.length}</strong>
          </div>
        </article>
        <article>
          <span className="compact-stats__icon">
            <Network size={18} />
          </span>
          <div>
            <small>Relasi model</small>
            <strong>{workspace.relationships.length}</strong>
          </div>
        </article>
        <article>
          <span className="compact-stats__icon compact-stats__icon--warning">
            <CircleHelp size={18} />
          </span>
          <div>
            <small>Attribute unknown</small>
            <strong>{unknownAttributes}</strong>
          </div>
        </article>
        <article>
          <span className="compact-stats__icon compact-stats__icon--success">
            <ShieldCheck size={18} />
          </span>
          <div>
            <small>Rata-rata evidence</small>
            <strong>{formatPercent(evidenceAverage)}</strong>
          </div>
        </article>
      </section>

      <section className="stakeholder-workbench">
        <aside className="stakeholder-browser">
          <label className="search-field">
            <Search size={16} />
            <span className="sr-only">Cari stakeholder</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari stakeholder"
            />
          </label>
          <div className="stakeholder-list">
            {filtered.map((stakeholder) => (
              <button
                key={stakeholder.id}
                type="button"
                className={`stakeholder-list__item${stakeholder.id === selected?.id ? ' stakeholder-list__item--active' : ''}`}
                onClick={() => setSelectedId(stakeholder.id)}
              >
                <span className="stakeholder-avatar" aria-hidden="true">
                  {stakeholder.name.slice(0, 2).toLocaleUpperCase('id-ID')}
                </span>
                <span>
                  <strong>{stakeholder.name}</strong>
                  <small>{stakeholder.roles.map((role) => roleLabels[role]).join(' · ')}</small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </aside>

        {selected ? (
          <div className="stakeholder-detail">
            <div className="stakeholder-detail__header">
              <span className="stakeholder-avatar stakeholder-avatar--large">
                {selected.name.slice(0, 2).toLocaleUpperCase('id-ID')}
              </span>
              <div>
                <div className="stakeholder-detail__title">
                  <h2>{selected.name}</h2>
                  <StatusBadge
                    tone={selected.provenance.kind === 'evidence' ? 'success' : 'warning'}
                  >
                    {provenanceLabels[selected.provenance.kind]}
                  </StatusBadge>
                </div>
                <p>
                  {selected.sector} · {selected.jurisdiction} · versi {selected.version}
                </p>
                <div className="tag-row">
                  {selected.roles.map((role) => (
                    <span key={role}>{roleLabels[role]}</span>
                  ))}
                </div>
              </div>
            </div>

            <section className="detail-section">
              <div className="detail-section__heading">
                <div>
                  <h3>Attribute & ketidakpastian</h3>
                  <p>Nilai dinormalisasi 0–1 untuk rule engine.</p>
                </div>
                <StatusBadge tone="info">
                  {formatPercent(selected.evidenceCoverage)} evidence coverage
                </StatusBadge>
              </div>
              <div className="attribute-grid">
                {selected.attributes.map((attribute) => (
                  <article
                    key={attribute.key}
                    className={`attribute-card${attribute.distribution ? '' : ' attribute-card--unknown'}`}
                  >
                    <div>
                      <span>{attribute.label}</span>
                      <StatusBadge
                        tone={
                          attribute.provenance === 'evidence'
                            ? 'success'
                            : attribute.provenance === 'unknown'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {provenanceLabels[attribute.provenance]}
                      </StatusBadge>
                    </div>
                    <strong>{distributionSummary(attribute.distribution)}</strong>
                    <progress
                      value={
                        attribute.distribution ? distributionCenter(attribute.distribution) : 0
                      }
                      max={1}
                    />
                    <small>
                      {attribute.note ??
                        (attribute.evidenceIds.length > 0
                          ? `${attribute.evidenceIds.length} evidence link`
                          : 'Belum ada rationale')}
                    </small>
                  </article>
                ))}
              </div>
            </section>

            <section className="detail-section">
              <div className="detail-section__heading">
                <div>
                  <h3>Relasi dan dependency</h3>
                  <p>Efek downstream dibatasi hop, horizon, dan strength.</p>
                </div>
              </div>
              {relatedEdges.length > 0 ? (
                <div className="relationship-list">
                  {relatedEdges.map((relationship) => {
                    const source = stakeholders.find(({ id }) => id === relationship.sourceId);
                    const target = stakeholders.find(({ id }) => id === relationship.targetId);
                    return (
                      <button
                        type="button"
                        key={relationship.id}
                        className="relationship-row"
                        onClick={() => {
                          setRelationshipEditorMode('edit');
                          setEditingRelationship(relationship);
                        }}
                      >
                        <span className="relationship-row__icon">
                          <Link2 size={16} />
                        </span>
                        <span>
                          <strong>{source?.name ?? relationship.sourceId}</strong>
                          <small>
                            {relationLabels[relationship.type]}
                            {relationship.bidirectional ? ' · dua arah' : ''}
                          </small>
                          <strong>{target?.name ?? relationship.targetId}</strong>
                        </span>
                        <span className="relationship-row__strength">
                          {distributionSummary(relationship.strength)}
                          <PencilLine size={14} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mini-empty">Belum ada relasi untuk stakeholder ini.</div>
              )}
            </section>

            <section className="detail-section">
              <div className="detail-section__heading">
                <div>
                  <h3>Actor–obligation assignments</h3>
                  <p>Initial state, prerequisite, dan exemption untuk simulation state machine.</p>
                </div>
              </div>
              {selectedAssignments.length > 0 ? (
                <div className="relationship-list">
                  {selectedAssignments.map((assignment) => (
                    <button
                      type="button"
                      key={assignment.id}
                      className="relationship-row"
                      onClick={() => setEditingAssignment(assignment)}
                    >
                      <span className="relationship-row__icon">
                        <ShieldCheck size={16} />
                      </span>
                      <span>
                        <strong>
                          {workspace.obligations.find(({ id }) => id === assignment.obligationId)
                            ?.name ?? assignment.obligationId}
                        </strong>
                        <small>
                          {assignment.initialState} · {assignment.mandatoryPrerequisiteIds.length}{' '}
                          prerequisite
                        </small>
                      </span>
                      <span className="relationship-row__strength">
                        Edit <PencilLine size={14} />
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mini-empty">Belum ada assignment untuk stakeholder ini.</div>
              )}
            </section>
          </div>
        ) : (
          <div className="empty-state">
            <Users size={27} />
            <h3>Belum ada stakeholder</h3>
            <p>Terima kandidat aktor pada compiler untuk membangun stakeholder model.</p>
          </div>
        )}
      </section>

      <section className="content-card assumption-register">
        <div className="content-card__header">
          <div>
            <h2>Assumption register</h2>
            <p>Nilai tanpa evidence harus memiliki rationale dan confidence.</p>
          </div>
          <div className="page-header__actions">
            <StatusBadge tone={workspace.assumptions.length > 0 ? 'warning' : 'neutral'}>
              {workspace.assumptions.length} asumsi
            </StatusBadge>
            <Button
              size="small"
              variant="secondary"
              icon={<Plus size={14} />}
              onClick={() => setShowAssumptionEditor(true)}
            >
              Tambah asumsi
            </Button>
          </div>
        </div>
        {workspace.assumptions.length > 0 ? (
          <div className="assumption-table" role="table" aria-label="Daftar asumsi">
            {workspace.assumptions.map((assumption) => (
              <div className="assumption-row" role="row" key={assumption.id}>
                <div role="cell">
                  <strong>{assumption.label}</strong>
                  <span>{assumption.rationale}</span>
                </div>
                <span role="cell">
                  {distributionSummary(
                    typeof assumption.value === 'object' ? assumption.value : null,
                  )}
                </span>
                <span role="cell">{assumption.owner}</span>
                <StatusBadge tone={assumption.provenance === 'analyst' ? 'warning' : 'neutral'}>
                  {provenanceLabels[assumption.provenance]}
                </StatusBadge>
              </div>
            ))}
          </div>
        ) : (
          <div className="mini-empty">
            Belum ada asumsi eksplisit pada workspace response. Lengkapi attribute yang `unknown`
            sebelum simulasi.
          </div>
        )}
      </section>

      {editingStakeholder && (
        <StakeholderEditorPanel
          stakeholder={editingStakeholder}
          mode={stakeholderEditorMode}
          busy={busy}
          onClose={() => setEditingStakeholder(null)}
          onSave={saveStakeholder}
        />
      )}
      {editingRelationship && (
        <RelationshipEditorPanel
          relationship={editingRelationship}
          mode={relationshipEditorMode}
          stakeholders={stakeholders}
          busy={busy}
          onClose={() => setEditingRelationship(null)}
          onSave={saveRelationship}
        />
      )}
      {editingAssignment && (
        <AssignmentEditorPanel
          assignment={editingAssignment}
          assignments={workspace.assignments}
          obligations={workspace.obligations}
          busy={busy}
          onClose={() => setEditingAssignment(null)}
          onSave={saveAssignment}
        />
      )}
      {showAssumptionEditor && (
        <AssumptionEditorPanel
          stakeholders={stakeholders}
          scenario={workspace.scenario}
          existingAssumptions={workspace.assumptions}
          defaultStakeholderId={selected?.id}
          busy={busy}
          onClose={() => setShowAssumptionEditor(false)}
          onSave={saveAssumption}
        />
      )}
    </div>
  );
}
