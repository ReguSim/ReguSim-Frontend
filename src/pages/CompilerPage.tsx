import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Filter,
  LockKeyhole,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { Button } from '../components/Button';
import { EvidenceDrawer } from '../components/EvidenceDrawer';
import { StatusBadge } from '../components/StatusBadge';
import {
  confidenceBand,
  formatPercent,
  modalityLabels,
  reviewStatusLabels,
} from '../domain/labels';
import type { CandidatePatch, CompilerCandidate, ProcessingJob, SourceAnchor } from '../domain/models';

type CompilerFilter = 'all' | 'pending' | 'low_confidence';

function candidateToPatch(candidate: CompilerCandidate): CandidatePatch {
  return {
    actorName: candidate.actorName,
    action: candidate.action,
    object: candidate.object,
    trigger: candidate.trigger,
    deadline: candidate.deadline,
    frequency: candidate.frequency,
    threshold: candidate.threshold,
    exception: candidate.exception,
    sanction: candidate.sanction,
    sector: candidate.sector,
  };
}

export function CompilerPage() {
  const { api, workspace, replaceWorkspace, showNotice } = useReguSim();
  const [selectedId, setSelectedId] = useState<string | null>(workspace?.candidates[0]?.id ?? null);
  const [filter, setFilter] = useState<CompilerFilter>('all');
  const [query, setQuery] = useState('');
  const [patch, setPatch] = useState<CandidatePatch>({});
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [openAnchor, setOpenAnchor] = useState<SourceAnchor | null>(null);
  const [compilerJob, setCompilerJob] = useState<ProcessingJob | null>(() =>
    workspace?.jobs.find(({ kind, status }) => kind === 'compiler' && ['queued', 'running'].includes(status)) ?? null,
  );

  const candidates = useMemo(() => workspace?.candidates ?? [], [workspace?.candidates]);
  const selected = candidates.find(({ id }) => id === selectedId) ?? candidates[0] ?? null;

  useEffect(() => {
    if (selected) setPatch(candidateToPatch(selected));
  }, [selected]);

  useEffect(() => {
    if (!api || !workspace || !compilerJob || !['queued', 'running'].includes(compilerJob.status)) return;
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => {
      void api.getProcessingJob(compilerJob.id, controller.signal).then(async (nextJob) => {
        if (controller.signal.aborted) return;
        if (['completed', 'failed', 'cancelled'].includes(nextJob.status)) {
          const nextWorkspace = await api.getWorkspace(workspace.project.id, controller.signal);
          if (controller.signal.aborted) return;
          setCompilerJob(nextJob);
          replaceWorkspace(nextWorkspace);
          showNotice(nextJob.status === 'completed' ? 'Compiler selesai. Tinjau setiap kandidat sebelum membekukan evidence.' : 'Compiler berhenti sebelum selesai. Periksa error job.');
        } else {
          setCompilerJob(nextJob);
        }
      }).catch((caught: unknown) => {
        if (!controller.signal.aborted) setLocalError(humanizeApiError(caught));
      });
    }, 750);
    return () => {
      globalThis.clearTimeout(timeout);
      controller.abort();
    };
  }, [api, compilerJob, replaceWorkspace, showNotice, workspace]);

  const filteredCandidates = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('id-ID');
    return candidates.filter((candidate) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'pending' && candidate.reviewStatus === 'pending') ||
        (filter === 'low_confidence' && candidate.confidence < 0.6);
      const matchesQuery =
        normalized.length === 0 ||
        `${candidate.actorName} ${candidate.action} ${candidate.object ?? ''}`
          .toLocaleLowerCase('id-ID')
          .includes(normalized);
      return matchesFilter && matchesQuery;
    });
  }, [candidates, filter, query]);

  if (!workspace || !api) return null;

  const pendingCount = candidates.filter(({ reviewStatus }) => reviewStatus === 'pending').length;
  const lowConfidenceCount = candidates.filter(({ confidence }) => confidence < 0.6).length;
  const acceptedCount = candidates.filter(({ reviewStatus }) => ['accepted', 'edited'].includes(reviewStatus)).length;
  const readyDocumentCount = workspace.documents.filter(({ parserStatus }) => parserStatus === 'ready').length;
  const evidence = selected?.evidence[0];
  const evidenceDocument = evidence
    ? workspace.documents.find(({ id }) => id === evidence.documentId)
    : undefined;
  const usesProposalReview = Boolean(evidenceDocument && evidenceDocument.roleDeclared !== false);

  const startCompiler = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      const job = await api.startCompiler(workspace.project.id);
      setCompilerJob(job);
      showNotice('Compiler dimulai dari passage dokumen yang sudah siap.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async (reviewStatus: CandidatePatch['reviewStatus']) => {
    if (!selected || usesProposalReview) return;
    setBusy(true);
    setLocalError(null);
    try {
      const nextWorkspace = await api.reviewCandidate(workspace.project.id, selected.id, {
        ...patch,
        reviewStatus,
      });
      replaceWorkspace(nextWorkspace);
      showNotice(
        reviewStatus === 'rejected'
          ? 'Kandidat ditolak dan tidak masuk evidence snapshot.'
          : 'Keputusan review tersimpan dengan provenance analis.',
      );
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  const freezeSnapshot = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      const snapshot = await api.freezeEvidenceSnapshot(workspace.project.id);
      replaceWorkspace(await api.getWorkspace(workspace.project.id));
      showNotice(`Evidence snapshot ${snapshot.version} dibekukan.`);
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workflow-page workflow-page--wide">
      <header className="page-header">
        <div><p className="eyebrow">02 · Human-confirmed model</p><h1>Review regulatory compiler</h1><p>AI membuat kandidat. Analis menerima, memperbaiki, atau menolak dengan passage sumber selalu terlihat.</p></div>
        <div className="page-header__actions"><Button variant="secondary" icon={<Sparkles size={17} />} disabled={busy || readyDocumentCount === 0 || Boolean(compilerJob && ['queued', 'running'].includes(compilerJob.status))} onClick={() => void startCompiler()}>{compilerJob && ['queued', 'running'].includes(compilerJob.status) ? 'Compiler berjalan…' : candidates.length > 0 ? 'Kompilasi ulang' : 'Jalankan compiler'}</Button><Button variant={workspace.evidenceSnapshot?.status === 'frozen' ? 'secondary' : 'primary'} icon={<LockKeyhole size={17} />} disabled={busy || pendingCount > 0 || candidates.length === 0} onClick={() => void freezeSnapshot()}>{workspace.evidenceSnapshot?.status === 'frozen' ? `Snapshot ${workspace.evidenceSnapshot.version}` : 'Bekukan evidence'}</Button></div>
      </header>

      {localError && <div className="inline-alert inline-alert--danger" role="alert"><AlertTriangle size={17} /><span>{localError}</span></div>}

      {compilerJob && ['queued', 'running'].includes(compilerJob.status) && <section className="job-progress" aria-live="polite"><div><Sparkles size={18} /><span><strong>Regulatory compiler berjalan</strong><small>{compilerJob.currentPhase}</small></span></div><progress value={compilerJob.progress} max={1}>{formatPercent(compilerJob.progress)}</progress><strong>{formatPercent(compilerJob.progress)}</strong></section>}

      <section className="compiler-summary">
        <div><small>Kandidat</small><strong>{candidates.length}</strong></div>
        <div><small>Diterima/diperbaiki</small><strong>{acceptedCount}</strong></div>
        <div><small>Perlu review</small><strong>{pendingCount}</strong></div>
        <div><small>Confidence rendah</small><strong>{lowConfidenceCount}</strong></div>
        <div className="compiler-summary__snapshot"><small>Evidence snapshot</small><strong>{workspace.evidenceSnapshot?.status === 'frozen' ? workspace.evidenceSnapshot.version : 'Draft'}</strong></div>
      </section>

      <section className="compiler-workbench">
        <aside className="candidate-browser" aria-label="Daftar kandidat compiler">
          <div className="candidate-browser__tools">
            <label className="search-field"><Search size={16} /><span className="sr-only">Cari kandidat</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari aktor atau tindakan" /></label>
            <div className="segmented-control" aria-label="Filter kandidat">
              <button type="button" className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>Semua</button>
              <button type="button" className={filter === 'pending' ? 'is-active' : ''} onClick={() => setFilter('pending')}>Review</button>
              <button type="button" className={filter === 'low_confidence' ? 'is-active' : ''} onClick={() => setFilter('low_confidence')}><Filter size={13} /> Rendah</button>
            </div>
          </div>
          <div className="candidate-list">
            {filteredCandidates.map((candidate) => (
              <button key={candidate.id} type="button" className={`candidate-list__item${candidate.id === selected?.id ? ' candidate-list__item--active' : ''}`} onClick={() => setSelectedId(candidate.id)}>
                <span className={`confidence-dot confidence-dot--${confidenceBand(candidate.confidence)}`} aria-hidden="true" />
                <span className="candidate-list__copy"><small>{modalityLabels[candidate.modality]}</small><strong>{candidate.actorName}</strong><span>{candidate.action}</span></span>
                <span className="candidate-list__end"><small>{formatPercent(candidate.confidence)}</small><ChevronRight size={15} /></span>
              </button>
            ))}
            {filteredCandidates.length === 0 && <div className="candidate-list__empty"><Search size={20} /><span>Tidak ada kandidat pada filter ini.</span></div>}
          </div>
        </aside>

        {selected ? (
          <div className="candidate-editor">
            <div className="candidate-editor__header">
              <div><StatusBadge tone={selected.reviewStatus === 'pending' ? 'warning' : selected.reviewStatus === 'rejected' ? 'danger' : 'success'}>{reviewStatusLabels[selected.reviewStatus]}</StatusBadge><h2>{modalityLabels[selected.modality]}</h2></div>
              <div className="confidence-score"><span>Extraction confidence</span><strong>{formatPercent(selected.confidence)}</strong></div>
            </div>
            <div className="candidate-editor__grid">
              <label className="form-field"><span>Aktor</span><input value={patch.actorName ?? ''} onChange={(event) => setPatch((current) => ({ ...current, actorName: event.target.value }))} /></label>
              <label className="form-field"><span>Sektor</span><input value={patch.sector ?? ''} onChange={(event) => setPatch((current) => ({ ...current, sector: event.target.value }))} placeholder="Belum diketahui" /></label>
              <label className="form-field candidate-editor__full"><span>Tindakan</span><textarea rows={2} value={patch.action ?? ''} onChange={(event) => setPatch((current) => ({ ...current, action: event.target.value }))} /></label>
              <label className="form-field candidate-editor__full"><span>Objek</span><textarea rows={2} value={patch.object ?? ''} onChange={(event) => setPatch((current) => ({ ...current, object: event.target.value || undefined }))} placeholder="Belum diketahui" /></label>
              <label className="form-field"><span>Trigger</span><input value={patch.trigger ?? ''} onChange={(event) => setPatch((current) => ({ ...current, trigger: event.target.value || undefined }))} placeholder="Belum diketahui" /></label>
              <label className="form-field"><span>Tenggat</span><input value={patch.deadline ?? ''} onChange={(event) => setPatch((current) => ({ ...current, deadline: event.target.value || undefined }))} placeholder="Belum diketahui" /></label>
              <label className="form-field candidate-editor__full"><span>Pengecualian</span><textarea rows={2} value={patch.exception ?? ''} onChange={(event) => setPatch((current) => ({ ...current, exception: event.target.value || undefined }))} placeholder="Tidak ditemukan" /></label>
              <label className="form-field candidate-editor__full"><span>Sanksi atau konsekuensi</span><textarea rows={2} value={patch.sanction ?? ''} onChange={(event) => setPatch((current) => ({ ...current, sanction: event.target.value || undefined }))} placeholder="Tidak ditemukan" /></label>
            </div>

            {selected.validationIssues && selected.validationIssues.length > 0 && <div className="inline-alert inline-alert--warning"><AlertTriangle size={17} /><span>{selected.validationIssues.join(' ')}</span></div>}

            {usesProposalReview && (
              <div className="inline-alert inline-alert--warning">
                <AlertTriangle size={17} />
                <span>
                  Kandidat dari {evidenceDocument?.role === 'focus_regulation' ? 'regulasi fokus' : 'context/evidence'}
                  {' '}direview sebagai {evidenceDocument?.role === 'focus_regulation' ? 'policy delta' : 'graph change set'},
                  bukan dimaterialisasi langsung.{' '}
                  <Link to={`/projects/${workspace.project.id}/graph`}>Buka Graph & sumber.</Link>
                </span>
              </div>
            )}

            {evidence && (
              <button type="button" className="source-preview" onClick={() => setOpenAnchor(evidence)}>
                <span className="source-preview__heading"><span><CheckCircle2 size={15} /> {evidence.section ?? 'Source passage'}</span><small>{evidenceDocument?.title ?? evidence.documentId}</small></span>
                <q>{evidence.quote}</q>
                <span className="source-preview__open">Buka passage lengkap <ChevronRight size={14} /></span>
              </button>
            )}

            <div className="candidate-editor__actions">
              <Button variant="danger" icon={<X size={16} />} disabled={busy || usesProposalReview} onClick={() => void submitReview('rejected')}>Tolak</Button>
              <div><Button variant="secondary" disabled={busy || usesProposalReview} onClick={() => void submitReview('edited')}>Simpan perbaikan</Button><Button variant="primary" icon={<Check size={16} />} disabled={busy || usesProposalReview} onClick={() => void submitReview('accepted')}>Terima kandidat</Button></div>
            </div>
          </div>
        ) : (
          <div className="empty-state"><Search size={26} /><h3>Belum ada kandidat</h3><p>Jalankan compiler setelah dokumen selesai diparsing.</p></div>
        )}
      </section>

      {openAnchor && <EvidenceDrawer api={api} projectId={workspace.project.id} anchor={openAnchor} documentTitle={workspace.documents.find(({ id }) => id === openAnchor.documentId)?.title} onClose={() => setOpenAnchor(null)} />}
    </div>
  );
}
