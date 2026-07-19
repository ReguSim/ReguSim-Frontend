import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Cpu,
  Fingerprint,
  Gauge,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime, formatPercent } from '../domain/labels';

const statusLabels = {
  not_started: 'Belum dimulai',
  queued: 'Dalam antrean',
  running: 'Sedang berjalan',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  failed: 'Gagal',
} as const;

export function SimulationRunPage() {
  const { projectId } = useParams();
  const { api, workspace, replaceWorkspace, showNotice } = useReguSim();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [sourceBlocked, setSourceBlocked] = useState(true);
  const simulation = workspace?.simulation ?? null;
  const usesRoleAwareSources = (workspace?.documents.length ?? 0) === 0
    || workspace?.documents.some(({ roleDeclared }) => roleDeclared === true) === true;

  useEffect(() => {
    if (!api || !workspace || !simulation || !['queued', 'running'].includes(simulation.status)) return;
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => {
      void (async () => {
        try {
          const nextSimulation = await api.getSimulation(simulation.id, controller.signal);
          if (controller.signal.aborted) return;
          if (nextSimulation.status === 'completed') {
            const results = await api.getResults(nextSimulation.id, controller.signal);
            if (!controller.signal.aborted) {
              replaceWorkspace({ ...workspace, simulation: nextSimulation, results });
            }
          } else {
            replaceWorkspace({ ...workspace, simulation: nextSimulation });
          }
        } catch (caught) {
          if (!controller.signal.aborted) setLocalError(humanizeApiError(caught));
        }
      })();
    }, 850);
    return () => {
      globalThis.clearTimeout(timer);
      controller.abort();
    };
  }, [api, replaceWorkspace, simulation, workspace]);

  useEffect(() => {
    if (!api || !projectId) return;
    if (!usesRoleAwareSources) {
      setSourceBlocked(false);
      return;
    }
    const controller = new AbortController();
    void Promise.all([
      api.getProjectGraph(projectId, controller.signal),
      api.listPolicyDeltas(projectId, controller.signal),
    ]).then(([graph, deltas]) => {
      if (controller.signal.aborted) return;
      setSourceBlocked(
        !graph.composition.snapshotReady
        || deltas.some(({ reviewStatus, conflictCount }) => reviewStatus === 'pending' || (reviewStatus !== 'rejected' && conflictCount > 0))
        || !deltas.some(({ reviewStatus }) => reviewStatus === 'approved'),
      );
    }).catch((caught: unknown) => {
      if (!controller.signal.aborted) {
        setSourceBlocked(true);
        setLocalError(humanizeApiError(caught));
      }
    });
    return () => controller.abort();
  }, [api, projectId, usesRoleAwareSources]);

  if (!api || !workspace || !projectId) return null;

  const validate = async () => {
    if (!workspace.scenario) return;
    setBusy(true);
    setLocalError(null);
    try {
      const validation = await api.validateScenario(workspace.project.id, workspace.scenario.id);
      replaceWorkspace({ ...workspace, validation });
      showNotice(validation.valid ? 'Validation gate lulus.' : 'Validation gate masih memiliki blocker.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (!workspace.scenario) return;
    setBusy(true);
    setLocalError(null);
    try {
      const nextSimulation = await api.startSimulation(workspace.project.id, workspace.scenario.id);
      replaceWorkspace({ ...workspace, simulation: nextSimulation, results: null, report: null });
      showNotice('Simulation batch dimulai. Hasil lama tidak ditimpa.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!simulation) return;
    setBusy(true);
    setLocalError(null);
    try {
      const nextSimulation = await api.cancelSimulation(simulation.id);
      replaceWorkspace({ ...workspace, simulation: nextSimulation });
      showNotice('Simulation batch dibatalkan pada checkpoint konsisten.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const validation = workspace.validation;
  const canStart = Boolean(workspace.scenario && validation?.valid && !sourceBlocked && !['queued', 'running'].includes(simulation?.status ?? 'not_started'));

  return (
    <div className="workflow-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">05 · Deterministic simulation batch</p>
          <h1>Jalankan simulasi</h1>
          <p>Rule engine dan discrete-event loop berjalan tanpa panggilan LLM. Setiap batch menyimpan manifest, seed policy, dan run hash.</p>
        </div>
        <div className="page-header__actions">
          <Button variant="secondary" icon={<ShieldCheck size={17} />} disabled={busy || !workspace.scenario || ['queued', 'running'].includes(simulation?.status ?? '')} onClick={() => void validate()}>
            Validasi ulang
          </Button>
          {simulation && ['queued', 'running'].includes(simulation.status) ? (
            <Button variant="danger" icon={<Ban size={17} />} disabled={busy} onClick={() => void cancel()}>Batalkan batch</Button>
          ) : (
            <Button variant="primary" icon={<PlayCircle size={17} />} disabled={busy || !canStart} onClick={() => void start()}>
              {simulation?.status === 'completed' ? 'Jalankan batch baru' : 'Mulai simulasi'}
            </Button>
          )}
        </div>
      </header>

      {localError && <div className="inline-alert inline-alert--danger" role="alert"><AlertTriangle size={17} /><span>{localError}</span></div>}
      {sourceBlocked && (
        <div className="inline-alert inline-alert--warning" role="alert">
          <AlertTriangle size={17} />
          <span>
            Run diblokir: policy delta regulasi fokus belum disetujui atau masih memiliki konflik.{' '}
            <Link to={`/projects/${projectId}/graph`}>Tinjau Graph & sumber.</Link>
          </span>
        </div>
      )}

      {!workspace.scenario ? (
        <div className="empty-state empty-state--page"><RotateCcw size={28} /><h2>Scenario snapshot belum tersedia</h2><p>Simpan dan validasi skenario sebelum membuat simulation batch.</p><Link className="button button--primary button--medium" to={`/projects/${projectId}/scenario`}>Kembali ke skenario</Link></div>
      ) : (
        <>
          <section className="simulation-gate-grid">
            <article className={`gate-card gate-card--${validation?.valid ? 'pass' : 'blocked'}`}>
              <span>{validation?.valid ? <CheckCircle2 size={22} /> : <AlertTriangle size={22} />}</span>
              <div><small>Validation gate</small><strong>{validation?.valid ? 'Lulus' : 'Belum lulus'}</strong><p>{validation ? `${validation.issues.length} issue tercatat · ${formatDateTime(validation.checkedAt)}` : 'Belum divalidasi untuk snapshot ini.'}</p></div>
            </article>
            <article className="gate-card"><span><Fingerprint size={22} /></span><div><small>Scenario snapshot</small><strong>Versi {workspace.scenario.version}</strong><p>Rule set {workspace.scenario.ruleSetVersion} · base seed {workspace.scenario.baseSeed}</p></div></article>
            <article className="gate-card"><span><Cpu size={22} /></span><div><small>Batch size</small><strong>{workspace.scenario.runCount.toLocaleString('id-ID')} run</strong><p>Seed berurutan dan hasil dapat direproduksi.</p></div></article>
          </section>

          {validation && !validation.valid && (
            <section className="content-card simulation-blockers">
              <div className="content-card__header"><div><h2>Blocker sebelum run</h2><p>Perbaiki error; warning tetap harus dibaca dan dicatat.</p></div><StatusBadge tone="danger">{validation.issues.filter(({ severity }) => severity === 'error').length} error</StatusBadge></div>
              <div className="validation-list">{validation.issues.map((issue) => <article key={issue.id} className={`validation-item validation-item--${issue.severity}`}><AlertTriangle size={16} /><div><strong>{issue.title}</strong><p>{issue.detail}</p><code>{issue.targetPath}</code></div></article>)}</div>
            </section>
          )}

          <section className="content-card simulation-console" aria-live="polite">
            <div className="content-card__header"><div><h2>Simulation batch</h2><p>Progress berasal dari job lokal dan aman ditinggalkan; proyek dapat dibuka kembali.</p></div><StatusBadge tone={simulation?.status === 'completed' ? 'success' : simulation?.status === 'failed' ? 'danger' : simulation?.status === 'cancelled' ? 'warning' : 'info'}>{statusLabels[simulation?.status ?? 'not_started']}</StatusBadge></div>
            {simulation ? (
              <div className="simulation-console__body">
                <div className="simulation-progress-copy"><span className="simulation-pulse"><Gauge size={25} /></span><div><strong>{simulation.currentPhase ?? 'Menunggu proses'}</strong><p>{simulation.completedRuns.toLocaleString('id-ID')} dari {simulation.totalRuns.toLocaleString('id-ID')} run</p></div><strong>{formatPercent(simulation.progress)}</strong></div>
                <progress value={simulation.progress} max={1} />
                <dl className="simulation-metadata"><div><dt>Simulation ID</dt><dd><code>{simulation.id}</code></dd></div><div><dt>Scenario</dt><dd>v{simulation.scenarioVersion}</dd></div><div><dt>Mulai</dt><dd>{simulation.startedAt ? formatDateTime(simulation.startedAt) : '—'}</dd></div><div><dt>Run hash</dt><dd><code>{simulation.runHash?.slice(0, 18) ?? 'Dibuat setelah selesai'}</code></dd></div></dl>
                {simulation.status === 'completed' && <Link className="button button--primary button--medium simulation-results-link" to={`/projects/${projectId}/report`}><CheckCircle2 size={17} /> Buka ringkasan dampak</Link>}
              </div>
            ) : <div className="mini-empty"><PlayCircle size={19} /> Belum ada batch. Pastikan validation gate lulus, lalu mulai simulasi.</div>}
          </section>

          <div className="data-boundary-note simulation-boundary"><strong>Frekuensi simulasi bukan probabilitas dunia nyata.</strong><p>Batch mengeksplorasi konsekuensi di bawah struktur, parameter, dan asumsi yang tercatat; hasil wajib ditinjau manusia.</p></div>
        </>
      )}
    </div>
  );
}
