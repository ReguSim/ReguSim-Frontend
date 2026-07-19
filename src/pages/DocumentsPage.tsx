import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  FileSearch,
  FileText,
  Fingerprint,
  PencilLine,
} from 'lucide-react';
import { useReguSim } from '../app/useReguSim';
import { humanizeApiError } from '../api/ApiError';
import { Button } from '../components/Button';
import { DocumentImportPanel } from '../components/DocumentImportPanel';
import { DocumentMetadataPanel } from '../components/DocumentMetadataPanel';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime } from '../domain/labels';
import type {
  DocumentImportItem,
  DocumentMetadataInput,
  DocumentRecord,
  ProcessingJob,
} from '../domain/models';

function parserTone(status: DocumentRecord['parserStatus']): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'ready') return 'success';
  if (status === 'failed') return 'danger';
  if (status === 'needs_review') return 'warning';
  return 'info';
}

const parserLabel: Record<DocumentRecord['parserStatus'], string> = {
  queued: 'Menunggu',
  parsing: 'Diproses',
  ready: 'Siap',
  needs_review: 'Perlu tinjauan',
  failed: 'Gagal',
};

export function DocumentsPage() {
  const { api, workspace, replaceWorkspace, showNotice } = useReguSim();
  const [showImport, setShowImport] = useState(false);
  const [editingDocument, setEditingDocument] = useState<DocumentRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [jobs, setJobs] = useState<ProcessingJob[]>(() =>
    workspace?.jobs.filter(
      ({ kind, status }) =>
        ['document_import', 'embedding_index'].includes(kind) &&
        ['queued', 'running'].includes(status),
    ) ?? [],
  );
  const [manifestErrors, setManifestErrors] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!api || !workspace || jobs.length === 0 || jobs.every(({ status }) => !['queued', 'running'].includes(status))) return;
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => {
      void Promise.all(jobs.map((job) => ['queued', 'running'].includes(job.status) ? api.getProcessingJob(job.id, controller.signal) : Promise.resolve(job)))
        .then(async (nextJobs) => {
          if (controller.signal.aborted) return;
          const documentJobs = nextJobs.filter(({ kind }) => kind === 'document_import');
          const documentsCompleted =
            documentJobs.length > 0 &&
            documentJobs.every(({ status }) => ['completed', 'failed', 'cancelled'].includes(status));
          const semanticJobExists = nextJobs.some(({ kind }) => kind === 'embedding_index');
          const incompleteCount = documentJobs.filter(({ status }) => status !== 'completed').length;
          if (documentsCompleted && !semanticJobExists && incompleteCount === 0) {
            const indexJob = await api.queueRetrievalIndex(workspace.project.id, controller.signal);
            if (controller.signal.aborted) return;
            setJobs([...nextJobs, indexJob]);
            showNotice('Dokumen siap. Index semantic lokal sedang dibangun di background.');
            return;
          }
          setJobs(nextJobs);
          if (nextJobs.every(({ status }) => ['completed', 'failed', 'cancelled'].includes(status))) {
            replaceWorkspace(await api.getWorkspace(workspace.project.id));
            showNotice(incompleteCount === 0 ? 'Seluruh dokumen selesai diproses. Periksa warning dan source anchor.' : `${incompleteCount} dokumen gagal atau dibatalkan. Periksa error per job.`);
          }
        })
        .catch((caught: unknown) => {
          if (!controller.signal.aborted) setLocalError(humanizeApiError(caught));
        });
    }, 700);
    return () => {
      globalThis.clearTimeout(timeout);
      controller.abort();
    };
  }, [api, jobs, replaceWorkspace, showNotice, workspace]);

  const documents = workspace?.documents ?? [];
  const readyCount = documents.filter(({ parserStatus }) => parserStatus === 'ready').length;
  const warningCount = documents.filter(({ warnings }) => warnings.length > 0).length;
  const passageCount = documents.reduce((total, document) => total + (document.passageCount ?? 0), 0);
  const focusCount = documents.filter(({ role }) => role === 'focus_regulation').length;
  const contextCount = documents.filter(({ role }) => role === 'context').length;

  const trackedJobs = useMemo(
    () => jobs.length > 0 ? jobs : workspace?.jobs.filter(({ kind }) => kind === 'document_import').slice(0, 1) ?? [],
    [jobs, workspace?.jobs],
  );
  const activeJobs = trackedJobs.filter(({ status }) => ['queued', 'running'].includes(status));
  const activeDocumentJobs = activeJobs.filter(({ kind }) => kind === 'document_import');
  const activeEmbeddingJobs = activeJobs.filter(({ kind }) => kind === 'embedding_index');
  const batchProgress = trackedJobs.length === 0 ? 0 : trackedJobs.reduce((sum, item) => sum + item.progress, 0) / trackedJobs.length;

  if (!workspace || !api) return null;

  const handleImport = async (items: DocumentImportItem[]) => {
    setBusy(true);
    setLocalError(null);
    try {
      const batch = await api.importDocuments(workspace.project.id, items);
      setJobs(batch.jobs);
      setManifestErrors(batch.manifestErrors.map(({ fileName, message }) => `${fileName}: ${message}`));
      setShowImport(false);
      showNotice('Import dimulai. Anda dapat tetap berada di ruang kerja ini.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
      throw caught;
    } finally {
      setBusy(false);
    }
  };

  const handleMetadataSave = async (metadata: DocumentMetadataInput) => {
    if (!editingDocument) return;
    setBusy(true);
    setLocalError(null);
    try {
      const nextWorkspace = await api.updateDocumentMetadata(
        workspace.project.id,
        editingDocument.id,
        metadata,
      );
      replaceWorkspace(nextWorkspace);
      setEditingDocument(null);
      showNotice('Metadata diperbarui tanpa mengubah file sumber.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workflow-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">01 · Evidence intake</p>
          <h1>Dokumen sumber</h1>
          <p>
            Masukkan regulasi baru sebagai fokus simulasi atau tambahkan context/evidence opsional.
            Starter baseline graph dan lexical evidence index sudah terikat dari awal. Starter ini
            hanya template struktur ber-confidence rendah, bukan corpus regulasi resmi.
          </p>
        </div>
        <Button variant="primary" icon={<FilePlus2 size={17} />} onClick={() => setShowImport(true)}>
          Impor dokumen
        </Button>
      </header>

      {localError && <div className="inline-alert inline-alert--danger" role="alert"><AlertTriangle size={17} /><span>{localError}</span></div>}

      {activeJobs.length > 0 && (
        <section className="job-progress" aria-live="polite">
          <div>
            <FileSearch size={18} />
            <span>
              <strong>
                {activeDocumentJobs.length > 0
                  ? `Parsing ${activeDocumentJobs.length} dokumen`
                  : `Membangun index semantic ${activeEmbeddingJobs.length} pekerjaan`}
              </strong>
              <small>{activeJobs.map(({ currentPhase }) => currentPhase).join(' · ')}</small>
            </span>
          </div>
          <progress value={batchProgress} max={1}>{Math.round(batchProgress * 100)}%</progress>
          <strong>{Math.round(batchProgress * 100)}%</strong>
        </section>
      )}

      {manifestErrors.length > 0 && <div className="inline-alert inline-alert--warning" role="alert"><AlertTriangle size={17} /><span>Metadata manifest tidak diterapkan untuk: {manifestErrors.join(' ')}</span></div>}

      <section className="compact-stats" aria-label="Ringkasan dokumen">
        <article><span className="compact-stats__icon"><FileText size={18} /></span><div><small>Total dokumen</small><strong>{documents.length}</strong></div></article>
        <article><span className="compact-stats__icon compact-stats__icon--success"><CheckCircle2 size={18} /></span><div><small>Siap dianalisis</small><strong>{readyCount}</strong></div></article>
        <article><span className="compact-stats__icon compact-stats__icon--warning"><AlertTriangle size={18} /></span><div><small>Memiliki warning</small><strong>{warningCount}</strong></div></article>
        <article><span className="compact-stats__icon"><Fingerprint size={18} /></span><div><small>Passage terjangkar</small><strong>{passageCount || '—'}</strong></div></article>
      </section>

      <section className="content-card">
        <div className="content-card__header">
          <div><h2>Daftar dokumen</h2><p>Hash file sumber tidak berubah ketika metadata atau anotasi diperbaiki.</p></div>
          <StatusBadge tone="info">{focusCount} fokus · {contextCount} context</StatusBadge>
        </div>
        {documents.length > 0 ? (
          <div className="document-list">
            {documents.map((document) => (
              <article className="document-row" key={document.id}>
                <span className="document-row__icon" aria-hidden="true"><FileText size={20} /></span>
                <div className="document-row__main">
                  <div className="document-row__title">
                    <h3>{document.title}</h3>
                    <StatusBadge tone={parserTone(document.parserStatus)}>{parserLabel[document.parserStatus]}</StatusBadge>
                    <StatusBadge>{document.status === 'official' ? 'Resmi' : document.status === 'draft' ? 'Draft' : 'Status belum diketahui'}</StatusBadge>
                    <StatusBadge tone={document.role === 'focus_regulation' ? 'warning' : 'info'}>
                      {document.role === 'focus_regulation' ? 'Regulasi fokus' : 'Context / evidence'}
                    </StatusBadge>
                  </div>
                  <p>{document.issuer} · {document.documentNumber || 'nomor belum diisi'} · versi {document.version}</p>
                  <div className="document-row__meta">
                    <span>{document.fileName}</span>
                    <span>Diimpor {formatDateTime(document.importedAt)}</span>
                    <code title={document.sha256}>SHA-256 {document.sha256.slice(0, 12)}…</code>
                    <span>{document.passageCount === null ? 'Passage menunggu backend' : `${document.passageCount} passage`}</span>
                  </div>
                  {document.warnings.length > 0 && (
                    <div className="document-warning"><AlertTriangle size={14} /><span>{document.warnings.join(' ')}</span></div>
                  )}
                </div>
                <Button size="small" variant="ghost" icon={<PencilLine size={15} />} onClick={() => setEditingDocument(document)}>
                  Metadata
                </Button>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <FilePlus2 size={28} />
            <h3>Belum ada dokumen</h3>
            <p>
              Unggah regulasi baru yang akan dianalisis. Tidak perlu memasukkan regulasi lama karena
              baseline graph sudah terikat pada proyek.
            </p>
            <Button variant="primary" onClick={() => setShowImport(true)}>Impor regulasi baru</Button>
          </div>
        )}
      </section>

      <section className="process-note">
        <strong>Setelah impor</strong>
        <ol><li>Periksa warning parser.</li><li>Tinjau passage sumber.</li><li>Review policy delta atau context change set.</li><li>Bekukan simulation snapshot.</li></ol>
      </section>

      {showImport && <DocumentImportPanel busy={busy} onClose={() => setShowImport(false)} onImport={handleImport} />}
      {editingDocument && <DocumentMetadataPanel document={editingDocument} busy={busy} onClose={() => setEditingDocument(null)} onSave={handleMetadataSave} />}
    </div>
  );
}
