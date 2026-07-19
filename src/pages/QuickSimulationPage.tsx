import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Gauge,
  Layers3,
  LoaderCircle,
  PlayCircle,
  Settings2,
  ShieldQuestion,
  TimerReset,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { Button } from '../components/Button';
import { DocumentImportPanel } from '../components/DocumentImportPanel';
import { StatusBadge } from '../components/StatusBadge';
import type {
  DocumentImportItem,
  QuickSimulationOptions,
  QuickSimulationPreparation,
} from '../domain/models';
import { formatPercent } from '../domain/labels';

const defaultOptions: QuickSimulationOptions = {
  runCount: 200,
  horizonDays: 90,
  profile: 'balanced',
};

const profileOptions: Array<{ value: QuickSimulationOptions['profile']; label: string; detail: string }> = [
  { value: 'balanced', label: 'Standar', detail: 'Asumsi awal seimbang.' },
  { value: 'deadline_pressure', label: 'Tekanan tenggat', detail: 'Memperbesar tekanan waktu dan pengawasan.' },
  { value: 'implementation_stress', label: 'Kesiapan rendah', detail: 'Menguji hambatan implementasi yang lebih tinggi.' },
  { value: 'edge_case_coverage', label: 'Cakupan tinggi', detail: 'Memperlebar distribusi dan menguji batas rendah/tinggi faktor utama.' },
];

const coveragePresets: Array<{
  id: 'standard' | 'maximum';
  label: string;
  detail: string;
  meta: string;
  options: QuickSimulationOptions;
}> = [
  {
    id: 'standard',
    label: 'Analisis standar',
    detail: 'Cepat untuk iterasi dan pengecekan awal.',
    meta: '200 run · 90 hari',
    options: defaultOptions,
  },
  {
    id: 'maximum',
    label: 'Cakupan tinggi',
    detail: '1.000 run inti + sensitivity boundary hingga 800 run tambahan.',
    meta: '1.000 run · 180 hari · rentang ekstrem',
    options: { runCount: 1000, horizonDays: 180, profile: 'edge_case_coverage' },
  },
];

const reasonLabels = {
  direct_subject: 'terkena kewajiban langsung',
  reporting_recipient: 'menerima laporan',
  supervisory_authority: 'otoritas pengawas',
  sector_dependency: 'ketergantungan sektor',
  baseline_relation: 'terhubung pada baseline',
  data_sharing_counterparty: 'terlibat pertukaran data',
} as const;

export function QuickSimulationPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { api, workspace, replaceWorkspace, showNotice } = useReguSim();
  const [preparation, setPreparation] = useState<QuickSimulationPreparation | null>(null);
  const [options, setOptions] = useState<QuickSimulationOptions>(defaultOptions);
  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async (nextOptions = options) => {
    if (!api || !projectId) return;
    try {
      const next = await api.prepareQuickSimulation(projectId, nextOptions);
      setPreparation(next);
      setOptions(next.options);
      replaceWorkspace(await api.getWorkspace(projectId));
    } catch (caught) {
      setError(humanizeApiError(caught));
    }
  };

  useEffect(() => {
    void refresh(defaultOptions);
    // The backend owns parsing/compiler state. Polling only refreshes the displayed status.
    const interval = globalThis.setInterval(() => {
      if (preparation?.status === 'compiling' || preparation?.status === 'awaiting_documents') {
        void refresh(preparation.options);
      }
    }, 1_000);
    return () => globalThis.clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, projectId, preparation?.status]);

  const applyOptions = async () => {
    setBusy(true);
    setError(null);
    await refresh(options);
    setBusy(false);
    showNotice('Skenario diperbarui. Pilihan ini akan ikut disimpan pada snapshot simulasi.');
  };

  const selectPreset = async (nextOptions: QuickSimulationOptions) => {
    setOptions(nextOptions);
    setBusy(true);
    setError(null);
    await refresh(nextOptions);
    setBusy(false);
  };

  if (!workspace || !api || !projectId) return null;

  const importDocuments = async (items: DocumentImportItem[]) => {
    const currentFocusCount = workspace.documents.filter(({ role }) => role === 'focus_regulation').length;
    const incomingFocusCount = items.filter(({ role }) => role === 'focus_regulation').length;
    if (currentFocusCount + incomingFocusCount !== 1) {
      setError('Quick Simulation memerlukan tepat satu regulasi fokus. Dokumen lain dapat ditambahkan sebagai context/evidence.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.importDocuments(projectId, items);
      setImportOpen(false);
      showNotice('Dokumen diterima. ReguSim sedang menyiapkan analisis otomatis.');
      await refresh(options);
    } catch (caught) {
      setError(humanizeApiError(caught));
      throw caught;
    } finally {
      setBusy(false);
    }
  };

  const run = async () => {
    if (!preparation) return;
    setBusy(true);
    setError(null);
    try {
      await api.runQuickSimulation(projectId, preparation.id);
      replaceWorkspace(await api.getWorkspace(projectId));
      showNotice(`Simulasi ${preparation.options.runCount} run dimulai. Hasil tetap ditandai sebagai keluaran model.`);
      void navigate(`/projects/${projectId}/simulation`);
    } catch (caught) {
      setError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const focusReady = workspace.documents.some(({ role, parserStatus }) => role === 'focus_regulation' && parserStatus === 'ready');
  const status = preparation?.status ?? 'awaiting_documents';
  const ready = status === 'ready';
  const settingsChanged = Boolean(preparation && JSON.stringify(preparation.options) !== JSON.stringify(options));
  const activePreset = coveragePresets.find(({ options: presetOptions }) => JSON.stringify(presetOptions) === JSON.stringify(options))?.id ?? null;

  return (
    <div className="quick-page">
      <header className="quick-hero">
        <div>
          <p className="eyebrow">Regulation Impact Simulator</p>
          <h1>Unggah regulasi. Pahami dampaknya.</h1>
          <p>ReguSim menemukan entitas yang terkait, kewajiban, tenggat, evidence, dan skenario secara otomatis. Context tambahan bersifat opsional.</p>
        </div>
        <div className="quick-hero__actions">
          <Button variant="secondary" icon={<FileUp size={17} />} onClick={() => setImportOpen(true)} disabled={busy}>
            {focusReady ? 'Tambah context' : 'Unggah regulasi'}
          </Button>
        </div>
      </header>

      <section className="quick-boundary" role="note">
        <ShieldQuestion size={19} />
        <p>Hasil adalah eksplorasi skenario berbasis evidence dan model lokal—bukan nasihat hukum atau tanggapan resmi institusi.</p>
      </section>

      <section className="quick-settings" aria-label="Pengaturan simulasi">
        <div className="quick-settings__heading">
          <span><Layers3 size={18} /></span>
          <div><strong>Pilih kedalaman analisis</strong><p>Gunakan standar untuk iterasi atau cakupan tinggi untuk mengeksplorasi lebih banyak kondisi ekstrem.</p></div>
        </div>
        <div className="quick-preset-grid">
          {coveragePresets.map((preset) => (
            <button type="button" key={preset.id} className={activePreset === preset.id ? 'is-active' : ''} aria-pressed={activePreset === preset.id} disabled={busy} onClick={() => void selectPreset(preset.options)}>
              <span>{preset.id === 'maximum' ? <Gauge size={19} /> : <TimerReset size={19} />}</span>
              <div><strong>{preset.label}</strong><p>{preset.detail}</p><small>{preset.meta}</small></div>
              <CheckCircle2 size={18} />
            </button>
          ))}
        </div>
        <p className="quick-coverage-note"><ShieldQuestion size={15} /> Cakupan tinggi memperluas ruang eksplorasi, tetapi tidak menjamin seluruh edge case dunia nyata sudah ditemukan.</p>
        <details className="quick-advanced-settings">
          <summary><Settings2 size={16} /> Atur manual</summary>
          <div className="quick-settings__controls">
            <OptionGroup label="Durasi simulasi" icon={<TimerReset size={15} />}>
              {([30, 90, 180] as const).map((horizonDays) => (
                <ChoiceButton key={horizonDays} active={options.horizonDays === horizonDays} onClick={() => setOptions((current) => ({ ...current, horizonDays }))}>{horizonDays} hari</ChoiceButton>
              ))}
            </OptionGroup>
            <OptionGroup label="Monte Carlo inti" icon={<Gauge size={15} />}>
              {([100, 200, 500, 1000] as const).map((runCount) => (
                <ChoiceButton key={runCount} active={options.runCount === runCount} onClick={() => setOptions((current) => ({ ...current, runCount }))}>{runCount} run</ChoiceButton>
              ))}
            </OptionGroup>
            <OptionGroup label="Kondisi yang diuji" icon={<AlertTriangle size={15} />}>
              {profileOptions.map((profile) => (
                <ChoiceButton key={profile.value} active={options.profile === profile.value} title={profile.detail} onClick={() => setOptions((current) => ({ ...current, profile: profile.value }))}>{profile.label}</ChoiceButton>
              ))}
            </OptionGroup>
          </div>
          <div className="quick-settings__footer"><small>{settingsChanged ? 'Pilihan manual belum diterapkan.' : 'Pengaturan sudah tersimpan di snapshot.'}</small><Button size="small" variant="secondary" disabled={busy || !settingsChanged} onClick={() => void applyOptions()}>Terapkan pengaturan</Button></div>
        </details>
      </section>

      {(status === 'awaiting_documents' || status === 'compiling') && (
        <section className="quick-progress">
          <LoaderCircle className="spin" size={22} />
          <div>
            <strong>{status === 'compiling' ? 'Menemukan aturan dan keterkaitan yang relevan…' : 'Menunggu regulasi fokus siap diproses…'}</strong>
            <p>{status === 'compiling' ? 'Evidence ambigu dipisahkan untuk review dan tidak dimasukkan otomatis.' : 'PDF dengan text layer akan diproses secara lokal sebelum ringkasan ditampilkan.'}</p>
          </div>
        </section>
      )}

      {preparation && (ready || status === 'blocked') && <Preflight preparation={preparation} />}
      {preparation && preparation.warnings.length > 0 && <IssueList title="Catatan untuk reviewer" issues={preparation.warnings} tone="warning" />}
      {preparation && preparation.blockers.length > 0 && <IssueList title="Hal yang perlu diselesaikan" issues={preparation.blockers} tone="danger" />}
      {error && <div className="quick-error"><AlertTriangle size={17} />{error}</div>}

      <footer className="quick-footer">
        <Button variant="primary" icon={<PlayCircle size={17} />} onClick={() => void run()} disabled={!ready || busy || settingsChanged}>
          Jalankan {preparation?.options.runCount.toLocaleString('id-ID') ?? ''} run
        </Button>
        <Button variant="ghost" onClick={() => void navigate(`/projects/${projectId}/graph`)}>Buka detail analis</Button>
      </footer>
      {importOpen && <DocumentImportPanel busy={busy} onClose={() => setImportOpen(false)} onImport={importDocuments} />}
    </div>
  );
}

function Preflight({ preparation }: { preparation: QuickSimulationPreparation }) {
  return (
    <section className="quick-preflight" aria-label="Ringkasan sebelum simulasi">
      <div className="quick-preflight__heading">
        <div><p className="eyebrow">Sebelum dijalankan</p><h2>{preparation.status === 'ready' ? 'Simulasi siap' : 'Belum dapat dijalankan'}</h2><p>{preparation.focusDocumentTitle ?? 'Regulasi fokus belum dipilih'}</p></div>
        <StatusBadge tone={preparation.status === 'ready' ? 'success' : 'warning'}>{preparation.status === 'ready' ? 'Siap' : 'Perlu perhatian'}</StatusBadge>
      </div>
      <dl className="quick-facts">
        <div><dt>Entitas terdampak</dt><dd>{preparation.scope.length}</dd></div>
        <div><dt>Kewajiban ditemukan</dt><dd>{preparation.obligations.length}</dd></div>
        <div><dt>Evidence terverifikasi</dt><dd>{preparation.evidenceCoverage.acceptedCandidateCount}</dd></div>
        <div><dt>Coverage evidence</dt><dd>{formatPercent(preparation.evidenceCoverage.confidence)}</dd></div>
      </dl>
      <div className="quick-preflight__summary">
        <div><CheckCircle2 size={17} /><span><strong>Yang akan dipetakan</strong><small>{preparation.scope.slice(0, 3).map(({ name }) => name).join(', ')}{preparation.scope.length > 3 ? `, dan ${preparation.scope.length - 3} lainnya` : ''}</small></span></div>
        <div><TimerReset size={17} /><span><strong>Timeline</strong><small>{preparation.options.horizonDays} hari · {preparation.options.runCount} run · {profileOptions.find(({ value }) => value === preparation.options.profile)?.label}</small></span></div>
      </div>
      <details className="quick-detail-list">
        <summary>Lihat entitas, kewajiban, dan asumsi yang digunakan</summary>
        {preparation.scope.length > 0 && <div><h3>Entitas yang terkait</h3><ul>{preparation.scope.map((entity) => <li key={entity.stakeholderId}><strong>{entity.name}</strong><span>{entity.reasons.map((reason) => reasonLabels[reason]).join(' · ')}</span></li>)}</ul></div>}
        {preparation.obligations.length > 0 && <div><h3>Kewajiban dan tenggat</h3><ul>{preparation.obligations.map((obligation) => <li key={obligation.id}><strong>{obligation.label}</strong><span>{obligation.deadline ?? 'Tenggat tidak diekstrak'}</span></li>)}</ul></div>}
        {preparation.coordinationSignals.length > 0 && <div><h3>Koordinasi untuk ditinjau</h3><ul>{preparation.coordinationSignals.map((signal) => <li key={signal}>{signal}</li>)}</ul></div>}
        {preparation.assumptions.length > 0 && <div><h3>Asumsi eksplisit</h3><ul>{preparation.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul></div>}
      </details>
    </section>
  );
}

function OptionGroup({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return <div className="quick-option-group"><span>{icon}{label}</span><div>{children}</div></div>;
}

function ChoiceButton({ active, children, title, onClick }: { active: boolean; children: ReactNode; title?: string; onClick: () => void }) {
  return <button type="button" className={active ? 'is-active' : ''} aria-pressed={active} title={title} onClick={onClick}>{children}</button>;
}

function IssueList({ title, issues, tone }: { title: string; issues: QuickSimulationPreparation['warnings']; tone: 'warning' | 'danger' }) {
  return <details className={`quick-issues quick-issues--${tone}`}><summary><AlertTriangle size={18} /><strong>{title} ({issues.length})</strong></summary>{issues.map((issue) => <article key={`${issue.code}:${issue.detail ?? issue.message}`}><strong>{issue.message}</strong>{issue.detail && <p>{issue.detail}</p>}</article>)}</details>;
}
