import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Download,
  FileText,
  Network,
  ShieldQuestion,
  TimerReset,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { formatPercent } from '../domain/labels';
import { isLikelyEntityActorLabel } from '../domain/entityProjection';
import type { ExportArtifact } from '../domain/models';

type ReportView = 'summary' | 'entities' | 'obligations';

const stanceLabel = {
  supportive: 'cenderung mendukung',
  neutral: 'cenderung netral',
  concerned: 'memerlukan perhatian',
  resistant: 'berpotensi keberatan',
} as const;

const stanceTone = {
  supportive: 'success',
  neutral: 'info',
  concerned: 'warning',
  resistant: 'danger',
} as const;

export function ExecutiveReportPage() {
  const { projectId } = useParams();
  const { api, workspace, showNotice } = useReguSim();
  const [view, setView] = useState<ReportView>('summary');
  const [exporting, setExporting] = useState(false);
  const [artifact, setArtifact] = useState<ExportArtifact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const results = workspace?.results;

  const reactions = useMemo(
    () => [...(results?.reactions ?? [])]
      .filter(({ stakeholderName }) => isLikelyEntityActorLabel(stakeholderName))
      .sort((left, right) => right.modeledRisk - left.modeledRisk || right.confidence - left.confidence),
    [results?.reactions],
  );

  if (!projectId || !workspace || !api) return null;
  if (!results) {
    return <div className="quick-empty"><Network size={28} /><h1>Ringkasan dampak belum tersedia</h1><p>Jalankan Quick Simulation untuk membuat ringkasan eksekutif berbasis snapshot.</p><Link className="button button--primary button--medium" to={`/projects/${projectId}/quick`}>Buka Quick Simulation</Link></div>;
  }

  const exportRia = async () => {
    if (!workspace.simulation?.id) return;
    setExporting(true);
    setError(null);
    try {
      const next = await api.exportReport(projectId, workspace.simulation.id, 'pdf');
      setArtifact(next);
      showNotice('Impact Brief PDF siap diunduh.');
    } catch (caught) {
      setError(humanizeApiError(caught));
    } finally {
      setExporting(false);
    }
  };

  const topBottlenecks = results.bottlenecks.slice(0, 3);
  const obligations = results.obligationResults.slice(0, 6);
  const riskReaction = reactions[0];

  return (
    <div className="executive-report">
      <header className="executive-hero">
        <div>
          <p className="eyebrow">Ringkasan dampak</p>
          <h1>Apa yang perlu ditinjau dari regulasi ini?</h1>
          <p>Ringkasan ini menyederhanakan hasil simulasi menjadi dampak, pihak terkait, dan langkah review berikutnya.</p>
        </div>
        <div className="executive-hero__actions">
          <Button variant="primary" icon={<Download size={17} />} disabled={exporting} onClick={() => void exportRia()}>
            {exporting ? 'Menyiapkan PDF…' : 'Unduh Impact Brief PDF'}
          </Button>
          <Link className="button button--secondary button--medium" to={`/projects/${projectId}/analyst-report`}><FileText size={16} /> Detail RIA</Link>
        </div>
      </header>

      <section className="quick-boundary" role="note"><ShieldQuestion size={19} /><p>Posisi entitas, overlap, dan risiko di bawah adalah keluaran model. Semua perlu ditinjau bersama evidence sebelum dipakai sebagai keputusan.</p></section>
      {error && <div className="quick-error"><AlertTriangle size={17} />{error}</div>}
      {artifact && <section className="export-artifact" role="status"><span><Download size={20} /></span><div><strong>{artifact.fileName}</strong><p>Impact Brief telah disiapkan dengan checksum yang tervalidasi.</p><small><a href={artifact.downloadPath} download={artifact.fileName}>Unduh file PDF</a> untuk menyimpannya ke perangkat.</small></div><StatusBadge tone="success">Siap</StatusBadge></section>}

      <section className="executive-answer" aria-label="Jawaban utama simulasi">
        <div className="executive-answer__main">
          <span><AlertTriangle size={20} /></span>
          <div><small>Prioritas review pertama</small><strong>{riskReaction ? `${riskReaction.stakeholderName} — ${stanceLabel[riskReaction.stance]}` : 'Evidence dan timeline regulasi'}</strong><p>{riskReaction?.reasoningFactors?.[0]?.summary ?? riskReaction?.reasoning[0] ?? 'Periksa kewajiban, tenggat, dan koordinasi sebelum mengambil tindakan.'}</p></div>
        </div>
        <div className="executive-answer__facts"><span><strong>{reactions.length}</strong> entitas terpetakan</span><span><strong>{results.runCount.toLocaleString('id-ID')}</strong> run inti</span><span><strong>{results.sensitivity.totalAdditionalRuns.toLocaleString('id-ID')}</strong> boundary run</span></div>
      </section>

      <div className="executive-tabs" role="tablist" aria-label="Bagian ringkasan dampak">
        <TabButton active={view === 'summary'} onClick={() => setView('summary')}>Ringkasan</TabButton>
        <TabButton active={view === 'entities'} onClick={() => setView('entities')}>Respons per entitas</TabButton>
        <TabButton active={view === 'obligations'} onClick={() => setView('obligations')}>Kewajiban & tenggat</TabButton>
      </div>

      {view === 'summary' && <section className="executive-section-grid">
        <article className="executive-card executive-card--priority"><div className="executive-card__heading"><Building2 size={18} /><div><h2>Entitas yang perlu dilihat dulu</h2><p>Urutan berdasarkan risiko dan confidence model.</p></div></div>{reactions.slice(0, 4).map((reaction) => <Link key={reaction.stakeholderId} className="executive-entity-row" to={`/projects/${projectId}/impact?entity=${reaction.stakeholderId}`}><span><strong>{reaction.stakeholderName}</strong><small>{reaction.reasoningFactors?.[0]?.summary ?? reaction.reasoning[0] ?? 'Lihat detail dampak'}</small></span><StatusBadge tone={stanceTone[reaction.stance]}>{stanceLabel[reaction.stance]}</StatusBadge><ArrowRight size={15} /></Link>)}</article>
        <article className="executive-card"><div className="executive-card__heading"><TimerReset size={18} /><div><h2>Hal yang dapat memperlambat implementasi</h2><p>Driver yang paling sering muncul di batch ini.</p></div></div><ol className="executive-driver-list">{topBottlenecks.map((item, index) => <li key={item.id}><span>{index + 1}</span><div><strong>{item.label}</strong><small>{item.scope}</small></div><b>{formatPercent(item.frequency)}</b></li>)}</ol><p className="executive-card__note">Mulai review dari tenggat, kelengkapan bukti, dan jalur koordinasi pada driver tertinggi.</p></article>
      </section>}

      {view === 'entities' && <section className="executive-card executive-card--full"><div className="executive-card__heading"><Building2 size={18} /><div><h2>Respons per entitas</h2><p>Setiap respons adalah posisi yang dimodelkan, bukan pernyataan resmi institusi.</p></div></div><div className="executive-entity-grid">{reactions.map((reaction) => <Link key={reaction.stakeholderId} className="executive-entity-card" to={`/projects/${projectId}/impact?entity=${reaction.stakeholderId}`}><div><span>{reaction.stakeholderName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}</span><StatusBadge tone={stanceTone[reaction.stance]}>{stanceLabel[reaction.stance]}</StatusBadge></div><strong>{reaction.stakeholderName}</strong><p>{reaction.reasoningFactors?.[0]?.summary ?? reaction.reasoning[0] ?? 'Buka detail untuk melihat dasar pemetaan.'}</p><small>Risiko model {formatPercent(reaction.modeledRisk)} · confidence {formatPercent(reaction.confidence)}</small></Link>)}</div></section>}

      {view === 'obligations' && <section className="executive-card executive-card--full"><div className="executive-card__heading"><TimerReset size={18} /><div><h2>Kewajiban dan tenggat yang perlu diprioritaskan</h2><p>Fokus pada state dominan, waktu kepatuhan, dan pihak yang diberi kewajiban.</p></div></div><div className="executive-obligation-list">{obligations.map((item) => { const state = [...item.stateDistribution].sort((left, right) => right.frequency - left.frequency)[0]; return <article key={`${item.stakeholderId}:${item.obligationId}`}><div><strong>{item.obligationLabel}</strong><small>{item.stakeholderName}</small></div><span><small>Kondisi yang paling sering</small><b>{state ? `${state.state.replaceAll('_', ' ')} · ${formatPercent(state.frequency)}` : 'Belum tersedia'}</b></span><span><small>Estimasi patuh</small><b>{item.medianDaysToCompliant === null ? 'Belum tercapai' : `${item.medianDaysToCompliant} hari`}</b></span></article>; })}</div></section>}

      <section className="executive-map-link"><Network size={24} /><div><h2>Telusuri hubungan dan evidence</h2><p>Lihat bagaimana setiap entitas terhubung, apa perannya, dan passage sumber yang mendukung pemetaan.</p></div><Link className="button button--secondary button--medium" to={`/projects/${projectId}/graph`}>Buka peta entitas <ArrowRight size={16} /></Link></section>
      <div className="executive-links"><Link to={`/projects/${projectId}/results`}>Detail teknis & trace</Link><Link to={`/projects/${projectId}/audit`}>Asumsi & audit</Link><span>Run hash: <code>{results.runHash.slice(0, 12)}…</code></span></div>
    </div>
  );
}

function TabButton({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return <button type="button" role="tab" aria-selected={active} className={active ? 'is-active' : ''} onClick={onClick}>{children}</button>;
}
