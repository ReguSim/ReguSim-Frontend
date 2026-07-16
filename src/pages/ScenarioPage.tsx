import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Blocks,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  CopyPlus,
  LockKeyhole,
  PlayCircle,
  Save,
  Trash2,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { Button } from '../components/Button';
import { DistributionField } from '../components/DistributionField';
import { ScenarioEventPanel } from '../components/ScenarioEventPanel';
import { StatusBadge } from '../components/StatusBadge';
import { distributionSummary } from '../domain/distributions';
import { provenanceLabels } from '../domain/labels';
import type { PolicyDelta, Scenario, SourceComposition } from '../domain/models';

function createScenarioDraft(projectId: string, policyQuestion: string): Scenario {
  const now = new Date().toISOString();
  return {
    id: globalThis.crypto.randomUUID(),
    projectId,
    name: 'Skenario implementasi utama',
    version: 0,
    status: 'draft',
    policyObjective: policyQuestion,
    startDate: new Date().toISOString().slice(0, 10),
    horizonDays: 180,
    runCount: 200,
    baseSeed: 20260714,
    ruleSetVersion: '1.0.0',
    evidenceSnapshotVersion: null,
    selectedDocumentIds: [],
    selectedStakeholderIds: [],
    selectedObligationIds: [],
    assignmentIds: [],
    seedPolicy: 'fixed_sequence',
    parameters: [
      {
        key: 'enforcement_intensity',
        label: 'Intensitas pengawasan',
        distribution: { type: 'fixed', value: 0.5 },
        provenance: 'template',
        note: 'Baseline yang perlu domain review.',
      },
      {
        key: 'sanction_severity',
        label: 'Keparahan konsekuensi',
        distribution: { type: 'uniform', min: 0.3, max: 0.7 },
        provenance: 'template',
        note: 'Rentang awal.',
      },
      {
        key: 'guidance_clarity',
        label: 'Kejelasan pedoman',
        distribution: { type: 'triangular', min: 0.4, mode: 0.6, max: 0.8 },
        provenance: 'analyst',
        note: 'Perlu evidence atau expert input.',
      },
      {
        key: 'support_incentive_level',
        label: 'Dukungan dan insentif transisi',
        distribution: { type: 'uniform', min: 0.2, max: 0.6 },
        provenance: 'template',
        note: 'Rentang awal.',
      },
      {
        key: 'timeline_pressure',
        label: 'Tekanan tenggat',
        distribution: { type: 'uniform', min: 0.1, max: 0.4 },
        provenance: 'template',
        note: 'Rentang tekanan implementasi terhadap horizon.',
      },
    ],
    events: [],
    author: 'Analis lokal',
    createdAt: now,
    updatedAt: now,
  };
}

export function ScenarioPage() {
  const { projectId } = useParams();
  const { api, workspace, replaceWorkspace, showNotice } = useReguSim();
  const [draft, setDraft] = useState<Scenario | null>(() =>
    workspace?.scenario ? structuredClone(workspace.scenario) : null,
  );
  const [dirty, setDirty] = useState(false);
  const [showEventPanel, setShowEventPanel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [sourceComposition, setSourceComposition] = useState<SourceComposition | null>(
    workspace?.scenario?.sourceComposition ?? null,
  );
  const [policyDeltas, setPolicyDeltas] = useState<PolicyDelta[]>([]);

  const scenarioVersion = workspace?.scenario?.version;
  const scenarioId = workspace?.scenario?.id;
  useEffect(() => {
    if (workspace?.scenario) {
      setDraft(structuredClone(workspace.scenario));
      setDirty(false);
    }
  }, [scenarioId, scenarioVersion, workspace?.scenario]);

  useEffect(() => {
    if (!api || !projectId) return;
    const controller = new AbortController();
    void Promise.all([
      api.getProjectGraph(projectId, controller.signal),
      api.listPolicyDeltas(projectId, controller.signal),
    ])
      .then(([projectGraph, deltas]) => {
        if (controller.signal.aborted) return;
        setSourceComposition(projectGraph.composition);
        setPolicyDeltas(deltas);
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setLocalError(humanizeApiError(caught));
      });
    return () => controller.abort();
  }, [api, projectId]);

  const sortedEvents = useMemo(
    () => [...(draft?.events ?? [])].sort((left, right) => left.atDay - right.atDay),
    [draft?.events],
  );

  const usesRoleAwareSources = (workspace?.documents.length ?? 0) === 0
    || workspace?.documents.some(({ roleDeclared }) => roleDeclared === true) === true;

  const sourceGateIssues = useMemo(() => {
    const issues: string[] = [];
    if (!sourceComposition || sourceComposition.baseline.status !== 'ready') {
      issues.push('Baseline graph belum siap.');
    }
    if (!usesRoleAwareSources) return issues;
    if (!sourceComposition || sourceComposition.focusRegulation.status === 'missing') {
      issues.push('Regulasi fokus baru belum tersedia.');
    }
    if (sourceComposition?.focusRegulation.status === 'pending_review') {
      issues.push('Policy delta regulasi fokus masih menunggu review.');
    }
    if (policyDeltas.some(({ reviewStatus }) => reviewStatus === 'pending')) {
      issues.push('Selesaikan seluruh policy delta yang masih pending.');
    }
    if (policyDeltas.some(({ reviewStatus, conflictCount }) => reviewStatus !== 'rejected' && conflictCount > 0)) {
      issues.push('Policy delta masih memiliki konflik yang belum diselesaikan.');
    }
    if (!policyDeltas.some(({ reviewStatus }) => reviewStatus === 'approved')) {
      issues.push('Belum ada policy delta yang disetujui untuk simulasi.');
    }
    if (!sourceComposition?.snapshotReady) {
      issues.push('Simulation snapshot belum dapat dibekukan.');
    }
    return [...new Set(issues)];
  }, [policyDeltas, sourceComposition, usesRoleAwareSources]);

  if (!workspace || !api || !projectId) return null;

  const beginDraft = () => {
    const initial = createScenarioDraft(workspace.project.id, workspace.project.policyQuestion);
    initial.selectedDocumentIds = workspace.documents.map(({ id }) => id);
    initial.selectedStakeholderIds = workspace.stakeholders.map(({ id }) => id);
    initial.selectedObligationIds = workspace.obligations.map(({ id }) => id);
    initial.assignmentIds = workspace.assignments.map(({ id }) => id);
    initial.evidenceSnapshotVersion = workspace.evidenceSnapshot?.version ?? null;
    initial.sourceComposition = sourceComposition ?? undefined;
    setDraft(initial);
    setDirty(true);
  };

  const updateDraft = (patch: Partial<Scenario>) => {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setDirty(true);
  };

  const saveScenario = async () => {
    if (!draft) return;
    setBusy(true);
    setLocalError(null);
    try {
      const nextWorkspace = await api.createScenarioVersion(workspace.project.id, {
        ...draft,
        selectedDocumentIds: workspace.documents.map(({ id }) => id),
        selectedStakeholderIds: workspace.stakeholders.map(({ id }) => id),
        selectedObligationIds: workspace.obligations.map(({ id }) => id),
        assignmentIds: workspace.assignments.map(({ id }) => id),
        evidenceSnapshotVersion: workspace.evidenceSnapshot?.version ?? null,
        sourceComposition: sourceComposition ?? undefined,
      });
      replaceWorkspace(nextWorkspace);
      setDirty(false);
      showNotice(`Skenario disimpan sebagai versi ${nextWorkspace.scenario?.version ?? 'baru'}.`);
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const validateScenario = async () => {
    if (!workspace.scenario) return;
    if (sourceGateIssues.length > 0) {
      setLocalError('Simulation snapshot belum siap. Selesaikan review sumber dan policy delta terlebih dahulu.');
      return;
    }
    setBusy(true);
    setLocalError(null);
    try {
      const validation = await api.validateScenario(workspace.project.id, workspace.scenario.id);
      replaceWorkspace({ ...workspace, validation });
      showNotice(
        validation.valid
          ? 'Skenario valid dan siap dijalankan.'
          : 'Validasi menemukan item yang harus diperbaiki.',
      );
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  if (!draft) {
    return (
      <div className="workflow-page">
        <header className="page-header">
          <div>
            <p className="eyebrow">04 · Immutable scenario</p>
            <h1>Skenario & asumsi</h1>
            <p>
              Tetapkan horizon, event, rule set, dan seed sebagai snapshot yang dapat direproduksi.
            </p>
          </div>
        </header>
        <div className="empty-state empty-state--page">
          <CopyPlus size={28} />
          <h2>Belum ada skenario</h2>
          <p>Buat draft dari stakeholder, obligation, assignment, dan evidence snapshot terbaru.</p>
          <Button variant="primary" onClick={beginDraft}>
            Buat draft skenario
          </Button>
        </div>
      </div>
    );
  }

  const validation = workspace.validation;

  return (
    <div className="workflow-page workflow-page--wide">
      <header className="page-header">
        <div>
          <p className="eyebrow">04 · Immutable scenario</p>
          <h1>Skenario & asumsi</h1>
          <p>
            Setiap perubahan membuat versi baru. Run lama tetap terikat pada snapshot dan manifest
            asalnya.
          </p>
        </div>
        <div className="page-header__actions">
          <Button
            variant="secondary"
            icon={<CheckCircle2 size={17} />}
            disabled={busy || dirty || !workspace.scenario || sourceGateIssues.length > 0}
            onClick={() => void validateScenario()}
          >
            Validasi
          </Button>
          <Button
            variant="primary"
            icon={<Save size={17} />}
            disabled={busy || !dirty}
            onClick={() => void saveScenario()}
          >
            {busy ? 'Menyimpan…' : 'Simpan versi baru'}
          </Button>
        </div>
      </header>

      {localError && (
        <div className="inline-alert inline-alert--danger" role="alert">
          <AlertTriangle size={17} />
          <span>{localError}</span>
        </div>
      )}
      {workspace.evidenceSnapshot?.status !== 'frozen' && (
        <div className="inline-alert inline-alert--warning">
          <LockKeyhole size={17} />
          <span>
            Evidence snapshot belum dibekukan. Simulasi tidak dapat dijalankan sebelum review
            compiler dan stakeholder selesai.
          </span>
        </div>
      )}
      {sourceGateIssues.length > 0 && (
        <div className="inline-alert inline-alert--warning" role="alert">
          <Blocks size={17} />
          <span>
            Simulasi diblokir sampai komposisi sumber reproducible: {sourceGateIssues.join(' ')}
            {' '}<Link to={`/projects/${projectId}/graph`}>Buka Graph & sumber.</Link>
          </span>
        </div>
      )}

      {sourceComposition && (
        <section className="scenario-source-composition" aria-label="Komposisi sumber skenario">
          <div>
            <small>Baseline</small>
            <strong>{sourceComposition.baseline.label}</strong>
            <span>{sourceComposition.baseline.version ? `v${sourceComposition.baseline.version}` : 'version pinned'}</span>
          </div>
          <div>
            <small>Approved context overlay</small>
            <strong>{sourceComposition.projectContext.approvedItemIds.length} change set</strong>
            <span>{sourceComposition.projectContext.nodeCount} node · {sourceComposition.projectContext.edgeCount} edge</span>
          </div>
          <div>
            <small>Focus regulation / delta</small>
            <strong>{sourceComposition.focusRegulation.label}</strong>
            <span>{sourceComposition.focusRegulation.status.replace('_', ' ')}</span>
          </div>
          <div>
            <small>Snapshot hash</small>
            <strong>{sourceComposition.snapshotReady || !usesRoleAwareSources ? 'Reproducible' : 'Belum siap'}</strong>
            <code>{sourceComposition.snapshotHash ?? 'dibuat setelah approval'}</code>
          </div>
        </section>
      )}

      <section className="scenario-version-strip">
        <div>
          <small>Status</small>
          <StatusBadge tone={dirty ? 'warning' : draft.status === 'frozen' ? 'success' : 'info'}>
            {dirty ? 'Perubahan belum disimpan' : `Versi ${draft.version} · ${draft.status}`}
          </StatusBadge>
        </div>
        <div>
          <small>Evidence</small>
          <strong>{workspace.evidenceSnapshot?.version ?? 'Belum ada'}</strong>
        </div>
        <div>
          <small>Rule set</small>
          <strong>{draft.ruleSetVersion}</strong>
        </div>
        <div>
          <small>Seed policy</small>
          <strong>Fixed sequence · {draft.baseSeed}</strong>
        </div>
        <div>
          <small>Model scope</small>
          <strong>
            {draft.selectedStakeholderIds.length} aktor · {draft.assignmentIds.length} assignment
          </strong>
        </div>
      </section>

      <div className="scenario-layout">
        <section className="content-card scenario-config">
          <div className="content-card__header">
            <div>
              <h2>Konfigurasi utama</h2>
              <p>Nilai ini masuk ke immutable scenario snapshot.</p>
            </div>
          </div>
          <div className="scenario-config__body">
            <label className="form-field">
              <span>Nama skenario</span>
              <input
                value={draft.name}
                onChange={(event) => updateDraft({ name: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Policy objective</span>
              <textarea
                rows={3}
                value={draft.policyObjective}
                onChange={(event) => updateDraft({ policyObjective: event.target.value })}
              />
            </label>
            <div className="scenario-config__grid">
              <label className="form-field">
                <span>Tanggal mulai</span>
                <input
                  type="date"
                  value={draft.startDate}
                  onChange={(event) => updateDraft({ startDate: event.target.value })}
                />
              </label>
              <label className="form-field">
                <span>Horizon (hari)</span>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={draft.horizonDays}
                  onChange={(event) => updateDraft({ horizonDays: Number(event.target.value) })}
                />
              </label>
              <label className="form-field">
                <span>Monte Carlo runs</span>
                <select
                  value={draft.runCount}
                  onChange={(event) => updateDraft({ runCount: Number(event.target.value) })}
                >
                  <option value={100}>Quick · 100</option>
                  <option value={200}>Standard · 200</option>
                  <option value={500}>Standard+ · 500</option>
                  <option value={1000}>Extended · 1.000</option>
                </select>
              </label>
              <label className="form-field">
                <span>Base seed</span>
                <input
                  type="number"
                  min={0}
                  max={2147483647}
                  value={draft.baseSeed}
                  onChange={(event) => updateDraft({ baseSeed: Number(event.target.value) })}
                />
              </label>
              <label className="form-field">
                <span>Rule-set version</span>
                <input value={draft.ruleSetVersion} readOnly aria-readonly="true" />
                <small>
                  Versi rule baseline ditetapkan backend. Editor rule/version baru berada di luar MVP.
                </small>
              </label>
              <label className="form-field">
                <span>Author</span>
                <input
                  value={draft.author}
                  onChange={(event) => updateDraft({ author: event.target.value })}
                />
              </label>
            </div>
          </div>
        </section>

        <section className="content-card validation-card">
          <div className="content-card__header">
            <div>
              <h2>Validation gate</h2>
              <p>
                Missing field, duplicate atau scope conflict, prerequisite cycle, evidence snapshot,
                dan unsupported rule. Konflik assumption kanonis ditolak saat input disimpan.
              </p>
            </div>
            {validation && (
              <StatusBadge tone={validation.valid ? 'success' : 'danger'}>
                {validation.valid ? 'Lulus' : 'Belum lulus'}
              </StatusBadge>
            )}
          </div>
          {validation ? (
            <div className="validation-list">
              {validation.issues.length === 0 && (
                <div className="validation-pass">
                  <CheckCircle2 size={21} />
                  <strong>Tidak ada issue.</strong>
                  <span>Skenario siap untuk simulation batch.</span>
                </div>
              )}
              {validation.issues.map((issue) => (
                <article
                  key={issue.id}
                  className={`validation-item validation-item--${issue.severity}`}
                >
                  <AlertTriangle size={16} />
                  <div>
                    <strong>{issue.title}</strong>
                    <p>{issue.detail}</p>
                    <code>{issue.targetPath}</code>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mini-empty">
              <CheckCircle2 size={19} /> Simpan perubahan, lalu jalankan validasi.
            </div>
          )}
          {validation?.valid && !dirty && sourceGateIssues.length === 0 && (
            <Link
              className="button button--primary button--medium validation-card__action"
              to={`/projects/${projectId}/simulation`}
            >
              <PlayCircle size={17} /> Lanjut ke simulasi
            </Link>
          )}
        </section>
      </div>

      <section className="content-card scenario-parameters">
        <div className="content-card__header">
          <div>
            <h2>Parameter & uncertainty</h2>
            <p>Distribusi eksplisit menggantikan randomness LLM di dalam loop.</p>
          </div>
          <StatusBadge tone="warning">
            {draft.parameters.filter(({ provenance }) => provenance !== 'evidence').length}{' '}
            non-evidence
          </StatusBadge>
        </div>
        <div className="scenario-parameter-grid">
          {draft.parameters.map((parameter) => (
            <div className="scenario-parameter" key={parameter.key}>
              <div>
                <StatusBadge
                  tone={
                    parameter.provenance === 'evidence'
                      ? 'success'
                      : parameter.provenance === 'analyst'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {provenanceLabels[parameter.provenance]}
                </StatusBadge>
                <small>{distributionSummary(parameter.distribution)}</small>
              </div>
              <DistributionField
                label={parameter.label}
                value={parameter.distribution}
                onChange={(distribution) => {
                  if (!distribution) return;
                  updateDraft({
                    parameters: draft.parameters.map((item) =>
                      item.key === parameter.key
                        ? { ...item, distribution, provenance: 'analyst' }
                        : item,
                    ),
                  });
                }}
              />
              <label className="form-field">
                <span>Rationale</span>
                <input
                  value={parameter.note}
                  onChange={(event) =>
                    updateDraft({
                      parameters: draft.parameters.map((item) =>
                        item.key === parameter.key
                          ? {
                              ...item,
                              note: event.target.value,
                              provenance: 'analyst',
                            }
                          : item,
                      ),
                    })
                  }
                />
              </label>
            </div>
          ))}
        </div>
      </section>

      <section className="content-card scenario-events">
        <div className="content-card__header">
          <div>
            <h2>Event calendar</h2>
            <p>Priority queue memproses event berdasarkan simulation day.</p>
          </div>
          <Button
            size="small"
            variant="secondary"
            icon={<CalendarPlus size={15} />}
            onClick={() => setShowEventPanel(true)}
          >
            Tambah event
          </Button>
        </div>
        {sortedEvents.length > 0 ? (
          <div className="event-timeline">
            {sortedEvents.map((event) => (
              <article key={event.id} className="event-row">
                <span className="event-row__day">
                  <small>Hari</small>
                  <strong>{event.atDay}</strong>
                </span>
                <span className="event-row__line" />
                <span className="event-row__icon">
                  <CalendarClock size={16} />
                </span>
                <div>
                  <strong>{event.label}</strong>
                  <p>
                    {event.date} · {event.targetStakeholderIds.length} target ·{' '}
                    {event.targetObligationIds.length} obligation
                  </p>
                </div>
                <StatusBadge tone={event.provenance === 'evidence' ? 'success' : 'warning'}>
                  {provenanceLabels[event.provenance]}
                </StatusBadge>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Hapus event ${event.label}`}
                  onClick={() =>
                    updateDraft({
                      events: draft.events.filter(({ id }) => id !== event.id),
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="mini-empty">
            <CalendarClock size={19} /> Belum ada event. Tambahkan publikasi, pedoman, tenggat, atau
            shock.
          </div>
        )}
      </section>

      {showEventPanel && (
        <ScenarioEventPanel
          startDate={draft.startDate}
          horizonDays={draft.horizonDays}
          stakeholders={workspace.stakeholders}
          obligations={workspace.obligations}
          onClose={() => setShowEventPanel(false)}
          onAdd={(event) => {
            updateDraft({ events: [...draft.events, event] });
            setShowEventPanel(false);
          }}
        />
      )}
    </div>
  );
}
