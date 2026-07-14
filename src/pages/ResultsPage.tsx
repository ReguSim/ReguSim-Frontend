import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Boxes,
  ChevronRight,
  Clock3,
  Fingerprint,
  GitBranch,
  Network,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { EvidenceDrawer } from '../components/EvidenceDrawer';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime, formatPercent, provenanceLabels, stateLabels } from '../domain/labels';
import type { SourceAnchor } from '../domain/models';

type ResultsView = 'overview' | 'stakeholders' | 'obligations' | 'trace';

const metricTone = {
  neutral: 'info',
  positive: 'success',
  warning: 'warning',
  danger: 'danger',
} as const;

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
        <div className="result-run-badge"><Fingerprint size={16} /><span><small>Run hash</small><code>{results.runHash.slice(0, 16)}…</code></span></div>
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
          <section className="content-card results-limitations">
            <div className="content-card__header"><div><h2>Limitasi wajib dibawa ke review</h2><p>Jangan memisahkan temuan dari batas modelnya.</p></div><StatusBadge tone="warning">{results.limitations.length} item</StatusBadge></div>
            <ul>{results.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
          </section>
          <section className="content-card results-manifest">
            <div className="content-card__header"><div><h2>Reproducibility manifest</h2><p>Snapshot yang membentuk batch ini.</p></div></div>
            <dl><div><dt>Scenario</dt><dd>{results.manifest.scenarioId} · v{results.manifest.scenarioVersion}</dd></div><div><dt>Rule set</dt><dd>{results.manifest.ruleSetVersion}</dd></div><div><dt>Evidence</dt><dd>{results.manifest.evidenceSnapshotVersion}</dd></div><div><dt>Seed</dt><dd>{results.manifest.seedPolicy} · {results.manifest.baseSeed}</dd></div><div><dt>Dibuat</dt><dd>{formatDateTime(results.generatedAt)}</dd></div></dl>
          </section>
        </div>
      )}

      {view === 'stakeholders' && (
        <section className="result-split-view">
          <aside className="result-entity-list">{results.reactions.map((reaction) => <button type="button" key={reaction.stakeholderId} className={reaction.stakeholderId === selectedReaction?.stakeholderId ? 'is-active' : ''} onClick={() => setSelectedStakeholderId(reaction.stakeholderId)}><span>{reaction.stakeholderName.slice(0, 2).toLocaleUpperCase('id-ID')}</span><div><strong>{reaction.stakeholderName}</strong><small>{reaction.stance} · {formatPercent(reaction.confidence)} confidence</small></div><ChevronRight size={15} /></button>)}</aside>
          {selectedReaction && <div className="result-entity-detail"><div className="result-entity-heading"><div><p className="eyebrow">Simulated reaction</p><h2>{selectedReaction.stakeholderName}</h2><p>{selectedReaction.likelyAction}</p></div><StatusBadge tone={selectedReaction.stance === 'oppose' ? 'danger' : selectedReaction.stance === 'support' ? 'success' : 'warning'}>{selectedReaction.stance}</StatusBadge></div><div className="result-detail-grid"><article><small>Confidence model</small><strong>{formatPercent(selectedReaction.confidence)}</strong></article><article><small>Evidence coverage</small><strong>{formatPercent(selectedReaction.evidenceCoverage)}</strong></article><article><small>Dependency</small><strong>{selectedReaction.dependencyNames.length}</strong></article></div><section><h3>Top drivers</h3><div className="driver-list">{selectedReaction.topDrivers.map((driver) => <article key={driver.key}><div><strong>{driver.label}</strong><StatusBadge tone={driver.provenance === 'evidence' ? 'success' : 'warning'}>{provenanceLabels[driver.provenance]}</StatusBadge></div><progress value={driver.magnitude} max={1} /><small>{driver.direction === 'pressure' ? 'Mendorong transisi' : 'Menambah friction'} · {formatPercent(driver.magnitude)}</small></article>)}</div></section><section><h3>Concern & assumption</h3><div className="concern-columns"><ul>{selectedReaction.concerns.map((item) => <li key={item}>{item}</li>)}</ul><ul>{selectedReaction.assumptions.map((item) => <li key={item}>{item}</li>)}</ul></div></section><section><h3>Evidence anchors</h3><div className="evidence-chip-row">{selectedReaction.evidence.map((anchor) => <button type="button" key={anchor.passageId} onClick={() => setOpenAnchor(anchor)}><BookOpen size={14} /> {anchor.section ?? anchor.passageId}</button>)}</div></section></div>}
        </section>
      )}

      {view === 'obligations' && (
        <section className="content-card obligation-results">
          <div className="content-card__header"><div><h2>Hasil per stakeholder–kewajiban</h2><p>Median hanya menghitung run yang mencapai state patuh.</p></div></div>
          <div className="obligation-result-table" role="table" aria-label="Hasil kewajiban"><div className="obligation-result-row obligation-result-row--header" role="row"><span>Stakeholder & kewajiban</span><span>State dominan</span><span>Median</span><span>P10–P90</span></div>{results.obligationResults.map((item) => { const dominant = [...item.stateDistribution].sort((a, b) => b.frequency - a.frequency)[0]; return <div className="obligation-result-row" role="row" key={`${item.stakeholderId}:${item.obligationId}`}><div><strong>{item.stakeholderName}</strong><small>{item.obligationLabel}</small></div><span><StatusBadge tone={dominant?.state === 'compliant' ? 'success' : 'warning'}>{dominant ? `${stateLabels[dominant.state]} · ${formatPercent(dominant.frequency)}` : 'Tidak ada data'}</StatusBadge></span><strong>{item.medianDaysToCompliant === null ? '—' : `${item.medianDaysToCompliant} hari`}</strong><span>{item.p10DaysToCompliant === null || item.p90DaysToCompliant === null ? '—' : `${item.p10DaysToCompliant}–${item.p90DaysToCompliant} hari`}</span></div>; })}</div>
        </section>
      )}

      {view === 'trace' && (
        <section className="trace-workbench">
          <div className="trace-list"><div className="trace-list__heading"><GitBranch size={17} /><div><strong>Transition trace</strong><small>{results.traces.length} entry tersimpan</small></div></div>{results.traces.map((trace) => <button type="button" key={trace.id} className={trace.id === selectedTrace?.id ? 'is-active' : ''} onClick={() => setSelectedTraceId(trace.id)}><span><small>{trace.simulationTime}</small><strong>{stateLabels[trace.fromState]} → {stateLabels[trace.toState]}</strong><p>{trace.stakeholderName} · {trace.eventLabel}</p></span><ChevronRight size={15} /></button>)}</div>
          {selectedTrace && <div className="trace-detail"><div className="trace-detail__heading"><span><Clock3 size={20} /></span><div><p className="eyebrow">Rule transition</p><h2>{stateLabels[selectedTrace.fromState]} → {stateLabels[selectedTrace.toState]}</h2><p>{selectedTrace.stakeholderName} · {selectedTrace.obligationLabel}</p></div></div><dl><div><dt>Event</dt><dd>{selectedTrace.eventLabel}</dd></div><div><dt>Rule</dt><dd><code>{selectedTrace.ruleId}</code> · v{selectedTrace.ruleSetVersion}</dd></div><div><dt>Reason code</dt><dd><code>{selectedTrace.reasonCode}</code></dd></div><div><dt>Seed</dt><dd>{selectedTrace.seed}</dd></div><div><dt>Sampled value</dt><dd>{selectedTrace.sampledValue.toFixed(3)}</dd></div><div><dt>Transition probability</dt><dd>{formatPercent(selectedTrace.transitionProbability)}</dd></div></dl><section><h3>Parameter pada transisi</h3><div className="parameter-chips">{Object.entries(selectedTrace.parameters).map(([key, value]) => <span key={key}><code>{key}</code><strong>{value.toFixed(2)}</strong></span>)}</div></section><section><h3>Provenance</h3><div className="trace-provenance"><StatusBadge tone={selectedTrace.evidenceIds.length ? 'success' : 'neutral'}>{selectedTrace.evidenceIds.length} evidence</StatusBadge><StatusBadge tone={selectedTrace.assumptionIds.length ? 'warning' : 'neutral'}>{selectedTrace.assumptionIds.length} asumsi</StatusBadge></div><div className="evidence-chip-row">{selectedTrace.evidenceIds.map((id) => { const anchor = evidenceById.get(id); return <button type="button" key={id} disabled={!anchor} onClick={() => anchor && setOpenAnchor(anchor)}><BookOpen size={14} /> {id}</button>; })}</div></section></div>}
        </section>
      )}

      <div className="data-boundary-note results-boundary"><strong>Hasil ini adalah scenario exploration, bukan causal prediction.</strong><p>Gunakan trace, evidence, asumsi, dan expert review bersama-sama sebelum menarik implikasi kebijakan.</p></div>

      {openAnchor && <EvidenceDrawer api={api} projectId={workspace.project.id} anchor={openAnchor} documentTitle={workspace.documents.find(({ id }) => id === openAnchor.documentId)?.title} onClose={() => setOpenAnchor(null)} />}
    </div>
  );
}
