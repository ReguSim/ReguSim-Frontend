import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Boxes,
  CalendarClock,
  ChevronRight,
  Clock3,
  Fingerprint,
  GitBranch,
  Network,
  ShieldAlert,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { EvidenceDrawer } from '../components/EvidenceDrawer';
import { StatusBadge } from '../components/StatusBadge';
import { distributionSummary } from '../domain/distributions';
import { formatDateTime, formatPercent, stateLabels } from '../domain/labels';
import type { EntityReaction, SensitivityNotPerformedReason, SourceAnchor } from '../domain/models';

type ResultsView = 'overview' | 'stakeholders' | 'obligations' | 'trace';

const metricTone = {
  neutral: 'info',
  positive: 'success',
  warning: 'warning',
  danger: 'danger',
} as const;

const sensitivityReasonLabels: Record<SensitivityNotPerformedReason, string> = {
  APPLICATION_LAYER_NOT_RUN: 'Lapisan aplikasi belum menjalankan analisis.',
  NO_BASELINE_RUNS: 'Baseline run tidak tersedia.',
  NO_VARIABLE_FACTORS: 'Tidak ada faktor bernilai rentang yang dapat diuji.',
  BATCH_CANCELLED: 'Batch dibatalkan sebelum analisis selesai.',
};

const stanceLabels: Record<EntityReaction['stance'], string> = {
  supportive: 'Mendukung',
  neutral: 'Netral',
  concerned: 'Khawatir',
  resistant: 'Resisten',
};

const stanceTones: Record<EntityReaction['stance'], 'success' | 'neutral' | 'warning' | 'danger'> = {
  supportive: 'success',
  neutral: 'neutral',
  concerned: 'warning',
  resistant: 'danger',
};

export function ResultsPage() {
  const { projectId } = useParams();
  const { api, workspace, replaceWorkspace } = useReguSim();
  const [view, setView] = useState<ResultsView>('overview');
  const [selectedStakeholderId, setSelectedStakeholderId] = useState<string | null>(workspace?.results?.reactions[0]?.stakeholderId ?? null);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(workspace?.results?.traces[0]?.id ?? null);
  const [openAnchor, setOpenAnchor] = useState<SourceAnchor | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const simulationId = workspace?.simulation?.id;
  const simulationStatus = workspace?.simulation?.status;

  useEffect(() => {
    if (!api || !workspace || workspace.results || !simulationId || simulationStatus !== 'completed') return;
    const controller = new AbortController();
    void api.getResults(simulationId, controller.signal)
      .then((results) => {
        if (!controller.signal.aborted) replaceWorkspace({ ...workspace, results });
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setLocalError(humanizeApiError(caught));
      });
    return () => controller.abort();
  }, [api, replaceWorkspace, simulationId, simulationStatus, workspace]);

  const evidenceById = useMemo(() => {
    const anchors = [
      ...(workspace?.candidates.flatMap(({ evidence }) => evidence) ?? []),
      ...(workspace?.results?.reactions.flatMap(({ evidence }) => evidence) ?? []),
    ];
    return new Map(anchors.map((anchor) => [anchor.passageId, anchor]));
  }, [workspace?.candidates, workspace?.results?.reactions]);

  if (!api || !workspace || !projectId) return null;
  const results = workspace.results;

  if (!results) {
    return (
      <div className="workflow-page">
        <header className="page-header"><div><p className="eyebrow">06 · Computed output</p><h1>Hasil & trace</h1><p>Hasil tersedia setelah seluruh run selesai dan agregasi tersimpan.</p></div></header>
        {localError && <div className="inline-alert inline-alert--danger" role="alert"><AlertTriangle size={17} /><span>{localError}</span></div>}
        <div className="empty-state empty-state--page"><BarChart3 size={28} /><h2>Belum ada hasil yang dapat ditinjau</h2><p>Jalankan simulation batch yang valid atau tunggu agregasi job selesai.</p><Link className="button button--primary button--medium" to={`/projects/${projectId}/simulation`}>Buka simulasi</Link></div>
      </div>
    );
  }

  const selectedReaction = results.reactions.find(({ stakeholderId }) => stakeholderId === selectedStakeholderId) ?? results.reactions[0] ?? null;
  const selectedTrace = results.traces.find(({ id }) => id === selectedTraceId) ?? results.traces[0] ?? null;

  return (
    <div className="workflow-page workflow-page--wide">
      <header className="page-header">
        <div><p className="eyebrow">06 · Computed output</p><h1>Hasil & transition trace</h1><p>Telusuri distribusi state, bottleneck, stakeholder, kewajiban, dan setiap transisi hingga evidence atau asumsi asal.</p></div>
        <div className="page-header__actions">
          <Link className="button button--secondary button--medium" to={`/projects/${projectId}/impact`}>Impact & response</Link>
          <div className="result-run-badge"><Fingerprint size={16} /><span><small>Run hash</small><code>{results.runHash.slice(0, 16)}…</code></span></div>
        </div>
      </header>

      <div className="result-disclaimer"><ShieldAlert size={18} /><span>{results.disclaimer}</span></div>

      <section className="result-metrics">
        {results.metrics.map((metric) => <article key={metric.id}><div><small>{metric.label}</small><StatusBadge tone={metricTone[metric.tone]}>{metric.tone === 'positive' ? 'Outcome model' : 'Perlu ditinjau'}</StatusBadge></div><strong>{metric.value}</strong><p>{metric.detail}</p></article>)}
      </section>

      <div className="results-tabs" role="tablist" aria-label="Tampilan hasil">
        <button type="button" role="tab" aria-selected={view === 'overview'} className={view === 'overview' ? 'is-active' : ''} onClick={() => setView('overview')}><BarChart3 size={16} /> Ringkasan</button>
        <button type="button" role="tab" aria-selected={view === 'stakeholders'} className={view === 'stakeholders' ? 'is-active' : ''} onClick={() => setView('stakeholders')}><Users size={16} /> Stakeholder</button>
        <button type="button" role="tab" aria-selected={view === 'obligations'} className={view === 'obligations' ? 'is-active' : ''} onClick={() => setView('obligations')}><Boxes size={16} /> Kewajiban</button>
        <button type="button" role="tab" aria-selected={view === 'trace'} className={view === 'trace' ? 'is-active' : ''} onClick={() => setView('trace')}><GitBranch size={16} /> Transition trace</button>
      </div>

      {view === 'overview' && (
        <div className="results-overview">
          <section className="content-card">
            <div className="content-card__header"><div><h2>Distribusi state akhir</h2><p>Frekuensi agregat seluruh run dan pasangan stakeholder–kewajiban.</p></div><StatusBadge tone="info">{results.runCount.toLocaleString('id-ID')} run</StatusBadge></div>
            <div className="state-distribution">{results.overallStateDistribution.map((item) => <div key={item.state}><span><strong>{stateLabels[item.state]}</strong><small>{item.count.toLocaleString('id-ID')} observasi</small></span><div><i style={{ width: formatPercent(item.frequency) }} /><strong>{formatPercent(item.frequency)}</strong></div></div>)}</div>
          </section>
          <section className="content-card">
            <div className="content-card__header"><div><h2>Bottleneck utama</h2><p>Driver yang paling sering menahan transisi.</p></div></div>
            <div className="bottleneck-list">{results.bottlenecks.map((item) => <article key={item.id}><span className="bottleneck-rank"><Network size={16} /></span><div><strong>{item.label}</strong><p>{item.scope}</p><small>{item.evidenceIds.length} evidence · {item.assumptionIds.length} asumsi</small></div><strong>{formatPercent(item.frequency)}</strong></article>)}</div>
          </section>
          <section className="content-card results-top-drivers">
            <div className="content-card__header"><div><h2>Kontribusi driver model</h2><p>Mean contribution dari seluruh observasi driver dalam batch.</p></div><StatusBadge tone="info">{results.topDrivers.length} driver</StatusBadge></div>
            {results.topDrivers.length > 0 ? <div className="driver-list sensitivity-effects">{results.topDrivers.map((driver) => <article key={driver.key}><div><strong>{driver.label}</strong><StatusBadge tone="info">Derived</StatusBadge></div><progress value={driver.magnitude} max={1} /><small>{driver.direction === 'pressure' ? 'Mendorong transition pressure' : 'Menambah implementation friction'} · {formatPercent(driver.magnitude)}</small></article>)}</div> : <div className="mini-empty"><BarChart3 size={18} /> Belum ada kontribusi driver.</div>}
          </section>
          <section className="content-card results-sensitivity">
            <div className="content-card__header">
              <div><h2>Sensitivity satu-faktor-pada-satu-waktu</h2><p>Perubahan rate terlambat/tidak patuh ketika satu faktor digeser dan seed lain dipertahankan.</p></div>
              <StatusBadge tone={results.sensitivity.complete ? 'success' : results.sensitivity.cancelled ? 'danger' : 'warning'}>
                {results.sensitivity.complete ? 'Selesai' : results.sensitivity.cancelled ? 'Dibatalkan' : 'Tidak dijalankan'}
              </StatusBadge>
            </div>
            {results.sensitivity.performed ? (
              <>
                <div className="sensitivity-summary">
                  <article><small>Faktor dievaluasi</small><strong>{results.sensitivity.evaluatedFactorCount}/{results.sensitivity.candidateFactorCount}</strong></article>
                  <article><small>Run per arm</small><strong>{results.sensitivity.runsPerArm}</strong></article>
                  <article><small>Run tambahan</small><strong>{results.sensitivity.totalAdditionalRuns}</strong></article>
                  <article><small>Common seed</small><strong>{results.sensitivity.commonSeedSequence ? 'Ya' : 'Tidak'}</strong></article>
                </div>
                {results.sensitivity.effects.length > 0 ? (
                  <div className="driver-list sensitivity-effects">
                    {results.sensitivity.effects.map((effect) => <article key={effect.factorId}>
                      <div><strong>{effect.scope.label}</strong><StatusBadge tone={effect.direction === 'increases_risk' ? 'danger' : effect.direction === 'decreases_risk' ? 'success' : 'neutral'}>{effect.direction === 'increases_risk' ? 'Risiko naik' : effect.direction === 'decreases_risk' ? 'Risiko turun' : 'Netral'}</StatusBadge></div>
                      <progress value={effect.absoluteMagnitude} max={1} />
                      <small>Nilai {effect.lowValue.toFixed(2)} → {formatPercent(effect.lowMetric)} · baseline {formatPercent(effect.baselineMetric)} · nilai {effect.highValue.toFixed(2)} → {formatPercent(effect.highMetric)}</small>
                    </article>)}
                  </div>
                ) : <div className="mini-empty"><SlidersHorizontal size={18} /> Tidak ada effect yang selesai dihitung.</div>}
              </>
            ) : (
              <div className="sensitivity-unavailable"><SlidersHorizontal size={20} /><div><strong>Sensitivity belum tersedia untuk batch ini.</strong><p>{results.sensitivity.reason ? sensitivityReasonLabels[results.sensitivity.reason] : 'Backend tidak memberikan alasan tambahan.'}</p></div></div>
            )}
            <p className="sensitivity-disclaimer">{results.sensitivity.disclaimer}</p>
          </section>
          <section className="content-card results-timeline">
            <div className="content-card__header"><div><h2>Timeline event snapshot</h2><p>Event yang benar-benar masuk ke skenario batch ini, diurutkan berdasarkan simulation day.</p></div><StatusBadge tone="info">{results.timeline.length} event</StatusBadge></div>
            {results.timeline.length > 0 ? <div className="event-timeline">{results.timeline.map((event) => <article key={event.eventId} className="event-row"><span className="event-row__day"><small>Hari</small><strong>{event.simulationDay}</strong></span><span className="event-row__line" /><span className="event-row__icon"><CalendarClock size={16} /></span><div><strong>{event.label}</strong><p>{event.targetStakeholderIds.length} stakeholder · {event.targetObligationIds.length} obligation · severity {distributionSummary(event.severity)}</p></div><StatusBadge tone={event.evidenceIds.length > 0 ? 'success' : 'warning'}>{event.evidenceIds.length} evidence</StatusBadge></article>)}</div> : <div className="mini-empty"><CalendarClock size={18} /> Tidak ada event pada snapshot skenario.</div>}
          </section>
          <section className="content-card results-outliers">
            <div className="content-card__header"><div><h2>Run outlier tersimpan</h2><p>Seed berasal langsung dari persisted run summary, bukan dihitung ulang di frontend.</p></div><StatusBadge tone={results.outliers.length > 0 ? 'warning' : 'success'}>{results.outliers.length} outlier</StatusBadge></div>
            {results.outliers.length > 0 ? <div className="outlier-list">{results.outliers.map((run) => <article key={run.runIndex}><span><small>Run</small><strong>#{run.runIndex}</strong></span><div><strong>Seed {run.seed}</strong><p>{run.delayedCount} delayed · {run.nonCompliantCount} non-compliant · {run.transitionCount} transition</p></div><code>{run.manifestHash.slice(0, 14)}…</code></article>)}</div> : <div className="mini-empty"><Fingerprint size={18} /> Engine tidak menandai run outlier pada batch ini.</div>}
          </section>
          <section className="content-card results-limitations">
            <div className="content-card__header"><div><h2>Limitasi wajib dibawa ke review</h2><p>Jangan memisahkan temuan dari batas modelnya.</p></div><StatusBadge tone="warning">{results.limitations.length} item</StatusBadge></div>
            <ul>{results.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
          </section>
          <section className="content-card results-manifest">
            <div className="content-card__header"><div><h2>Reproducibility manifest</h2><p>Snapshot yang membentuk batch ini.</p></div></div>
            <dl>
              <div><dt>Scenario</dt><dd>{results.manifest.scenarioId} · v{results.manifest.scenarioVersion}</dd></div>
              <div><dt>Rule set</dt><dd>{results.manifest.ruleSetVersion}</dd></div>
              <div><dt>Evidence</dt><dd>{results.manifest.evidenceSnapshotVersion}</dd></div>
              <div><dt>Seed</dt><dd>{results.manifest.seedPolicy} · {results.manifest.baseSeed}</dd></div>
              {results.manifest.sourceComposition && (
                <>
                  <div><dt>Baseline</dt><dd><code>{results.manifest.sourceComposition.baseline.packId}@{results.manifest.sourceComposition.baseline.version}</code></dd></div>
                  <div><dt>Graph snapshot</dt><dd><code>{results.manifest.sourceComposition.graphSnapshotHash}</code></dd></div>
                  <div><dt>Approved overlays</dt><dd>{results.manifest.sourceComposition.approvedOverlayIds.join(', ') || 'Tidak ada'}</dd></div>
                  <div><dt>Approved policy deltas</dt><dd>{results.manifest.sourceComposition.approvedPolicyDeltaIds.join(', ') || 'Tidak ada'}</dd></div>
                  <div><dt>Regulasi fokus</dt><dd>{results.manifest.sourceComposition.focusRegulationDocumentIds.join(', ') || 'Tidak ada'}</dd></div>
                </>
              )}
              <div><dt>Dibuat</dt><dd>{formatDateTime(results.generatedAt)}</dd></div>
            </dl>
          </section>
        </div>
      )}

      {view === 'stakeholders' && (
        <section className="result-split-view">
          <aside className="result-entity-list">{results.reactions.map((reaction) => <button type="button" key={reaction.stakeholderId} className={reaction.stakeholderId === selectedReaction?.stakeholderId ? 'is-active' : ''} onClick={() => setSelectedStakeholderId(reaction.stakeholderId)}><span>{reaction.stakeholderName.slice(0, 2).toLocaleUpperCase('id-ID')}</span><div><strong>{reaction.stakeholderName}</strong><small>{stanceLabels[reaction.stance]} · {formatPercent(reaction.confidence)} confidence</small></div><ChevronRight size={15} /></button>)}</aside>
          {selectedReaction && <div className="result-entity-detail"><div className="result-entity-heading"><div><p className="eyebrow">Deterministic simulated reaction</p><h2>{selectedReaction.stakeholderName}</h2><p>{selectedReaction.simulatedQuote}</p></div><StatusBadge tone={stanceTones[selectedReaction.stance]}>{stanceLabels[selectedReaction.stance]}</StatusBadge></div><div className="result-detail-grid"><article><small>Modeled risk</small><strong>{formatPercent(selectedReaction.modeledRisk)}</strong></article><article><small>Modeled readiness</small><strong>{formatPercent(selectedReaction.modeledReadiness)}</strong></article><article><small>Confidence output</small><strong>{formatPercent(selectedReaction.confidence)}</strong></article><article><small>Influence input</small><strong>{selectedReaction.influence === null ? 'Tidak tersedia' : formatPercent(selectedReaction.influence)}</strong></article></div><section><h3>Reasoning & likely actions</h3><div className="concern-columns"><ul>{selectedReaction.reasoning.map((item) => <li key={item}>{item}</li>)}</ul><ul>{selectedReaction.likelyActions.map((item) => <li key={item}>{item}</li>)}</ul></div></section><section><h3>Concern & snapshot assumptions</h3><div className="concern-columns"><ul>{selectedReaction.concerns.map((item) => <li key={item}>{item}</li>)}</ul><ul>{selectedReaction.assumptionKeys.map((item) => <li key={item}>{item}</li>)}</ul></div></section><section><h3>Evidence anchors</h3><div className="evidence-chip-row">{selectedReaction.evidence.map((anchor) => <button type="button" key={anchor.passageId} onClick={() => setOpenAnchor(anchor)}><BookOpen size={14} /> {anchor.section ?? anchor.passageId}</button>)}</div></section><div className="data-boundary-note"><strong>Batas reaksi sintetis</strong><p>{selectedReaction.limitation}</p></div></div>}
        </section>
      )}

      {view === 'obligations' && (
        <section className="content-card obligation-results">
          <div className="content-card__header"><div><h2>Hasil per stakeholder–kewajiban</h2><p>Median hanya menghitung run yang mencapai state patuh.</p></div></div>
          <div className="obligation-result-table" role="table" aria-label="Hasil kewajiban"><div className="obligation-result-row obligation-result-row--header" role="row"><span>Stakeholder & kewajiban</span><span>State dominan</span><span>P50</span><span>P10–P90</span></div>{results.obligationResults.map((item) => { const dominant = [...item.stateDistribution].sort((a, b) => b.frequency - a.frequency)[0]; return <div className="obligation-result-row" role="row" key={`${item.stakeholderId}:${item.obligationId}`}><div><strong>{item.stakeholderName}</strong><small>{item.obligationLabel}</small></div><span><StatusBadge tone={dominant?.state === 'compliant' ? 'success' : 'warning'}>{dominant ? `${stateLabels[dominant.state]} · ${formatPercent(dominant.frequency)}` : 'Tidak ada data'}</StatusBadge></span><strong>{item.medianDaysToCompliant === null ? '—' : `${item.medianDaysToCompliant} hari`}</strong><span>{item.p10DaysToCompliant === null || item.p90DaysToCompliant === null ? '—' : `${item.p10DaysToCompliant}–${item.p90DaysToCompliant} hari (n=${item.timeToCompliantObservedRunCount}/${item.timeToCompliantTotalRunCount})`}</span></div>; })}</div>
        </section>
      )}

      {view === 'trace' && (
        <section className="trace-workbench">
          <div className="trace-list"><div className="trace-list__heading"><GitBranch size={17} /><div><strong>Transition trace · run 0</strong><small>{results.traces.length} transition · {results.traceRunCount} run tersedia</small></div></div>{results.traces.map((trace) => <button type="button" key={trace.id} className={trace.id === selectedTrace?.id ? 'is-active' : ''} onClick={() => setSelectedTraceId(trace.id)}><span><small>{trace.simulationTime}</small><strong>{stateLabels[trace.fromState]} → {stateLabels[trace.toState]}</strong><p>{trace.stakeholderName} · {trace.eventLabel}</p></span><ChevronRight size={15} /></button>)}</div>
          {selectedTrace && <div className="trace-detail"><div className="trace-detail__heading"><span><Clock3 size={20} /></span><div><p className="eyebrow">Rule transition</p><h2>{stateLabels[selectedTrace.fromState]} → {stateLabels[selectedTrace.toState]}</h2><p>{selectedTrace.stakeholderName} · {selectedTrace.obligationLabel}</p></div></div><dl><div><dt>Event</dt><dd>{selectedTrace.eventLabel}</dd></div><div><dt>Rule</dt><dd><code>{selectedTrace.ruleId}</code> · v{selectedTrace.ruleSetVersion}</dd></div><div><dt>Reason code</dt><dd><code>{selectedTrace.reasonCode}</code></dd></div><div><dt>Seed</dt><dd>{selectedTrace.seed}</dd></div><div><dt>Sampled value</dt><dd>{selectedTrace.sampledValue.toFixed(3)}</dd></div><div><dt>Transition probability</dt><dd>{formatPercent(selectedTrace.transitionProbability)}</dd></div></dl><section><h3>Parameter pada transisi</h3><div className="parameter-chips">{Object.entries(selectedTrace.parameters).map(([key, value]) => <span key={key}><code>{key}</code><strong>{value.toFixed(2)}</strong></span>)}</div></section><section><h3>Provenance</h3><div className="trace-provenance"><StatusBadge tone={selectedTrace.evidenceIds.length ? 'success' : 'neutral'}>{selectedTrace.evidenceIds.length} evidence</StatusBadge><StatusBadge tone={selectedTrace.assumptionIds.length ? 'warning' : 'neutral'}>{selectedTrace.assumptionIds.length} asumsi</StatusBadge></div><div className="evidence-chip-row">{selectedTrace.evidenceIds.map((id) => { const anchor = evidenceById.get(id); return <button type="button" key={id} disabled={!anchor} onClick={() => anchor && setOpenAnchor(anchor)}><BookOpen size={14} /> {id}</button>; })}</div></section></div>}
        </section>
      )}

      <div className="data-boundary-note results-boundary"><strong>Hasil ini adalah scenario exploration, bukan causal prediction.</strong><p>Gunakan trace, evidence, asumsi, dan expert review bersama-sama sebelum menarik implikasi kebijakan.</p></div>

      {openAnchor && <EvidenceDrawer api={api} projectId={workspace.project.id} anchor={openAnchor} documentTitle={workspace.documents.find(({ id }) => id === openAnchor.documentId)?.title} onClose={() => setOpenAnchor(null)} />}
    </div>
  );
}
