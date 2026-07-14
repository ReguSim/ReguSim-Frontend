import { useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  CheckCircle2,
  DatabaseBackup,
  FileArchive,
  FileUp,
  FileWarning,
  Fingerprint,
  HardDrive,
  History,
  LockKeyhole,
  ShieldCheck,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { humanizeApiError } from '../api/ApiError';
import { useReguSim } from '../app/useReguSim';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { classificationLabels, formatDateTime } from '../domain/labels';
import type { DiagnosticArtifact, ProjectBackupArtifact } from '../domain/models';

export function OperationsAuditPage() {
  const navigate = useNavigate();
  const { api, workspace, clearWorkspace, refreshProjects, showNotice } = useReguSim();
  const [busyAction, setBusyAction] = useState<'backup' | 'restore' | 'import' | 'diagnostics' | 'delete' | null>(null);
  const [restoreBackupId, setRestoreBackupId] = useState('');
  const [portableBackupFile, setPortableBackupFile] = useState<File | null>(null);
  const [portableChecksum, setPortableChecksum] = useState('');
  const [includeDocumentContent, setIncludeDocumentContent] = useState(false);
  const [diagnosticConsent, setDiagnosticConsent] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [backupArtifact, setBackupArtifact] = useState<ProjectBackupArtifact | null>(null);
  const [diagnosticArtifact, setDiagnosticArtifact] = useState<DiagnosticArtifact | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!api || !workspace) return null;
  const project = workspace.project;
  const auditEntries = [...workspace.auditEntries].sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));

  const createBackup = async () => {
    setBusyAction('backup');
    setLocalError(null);
    try {
      const artifact = await api.backupProject(project.id);
      setBackupArtifact(artifact);
      setRestoreBackupId(artifact.backupId);
      showNotice('Backup proyek diverifikasi dan dikirim ke unduhan perangkat.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusyAction(null);
    }
  };

  const restoreBackup = async () => {
    if (!restoreBackupId.trim()) return;
    setBusyAction('restore');
    setLocalError(null);
    try {
      const restored = await api.restoreProjectBackup(project.id, restoreBackupId.trim());
      clearWorkspace();
      await refreshProjects();
      showNotice('Backup diverifikasi dan dipulihkan sebagai proyek lokal.');
      void navigate(`/projects/${restored.id}/documents`);
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusyAction(null);
    }
  };

  const checksum = portableChecksum.trim();
  const checksumValid = checksum.length === 0 || /^[a-f0-9]{64}$/i.test(checksum);

  const importPortableBackup = async () => {
    if (!portableBackupFile || !checksumValid) return;
    setBusyAction('import');
    setLocalError(null);
    try {
      const imported = await api.importProjectBackup(portableBackupFile, checksum || undefined);
      clearWorkspace();
      await refreshProjects();
      showNotice('Backup portabel diverifikasi dan dipulihkan sebagai proyek lokal.');
      void navigate(`/projects/${imported.id}/documents`);
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusyAction(null);
    }
  };

  const createDiagnostics = async () => {
    if (includeDocumentContent && !diagnosticConsent) return;
    setBusyAction('diagnostics');
    setLocalError(null);
    try {
      const artifact = await api.createDiagnosticBundle(project.id, includeDocumentContent);
      setDiagnosticArtifact(artifact);
      showNotice('Diagnostic bundle diverifikasi dan dikirim ke unduhan perangkat. Periksa sebelum dibagikan.');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setBusyAction(null);
    }
  };

  const deleteProject = async () => {
    if (deleteConfirmation !== project.name) return;
    setBusyAction('delete');
    setLocalError(null);
    try {
      await api.deleteProject(project.id, deleteConfirmation);
      clearWorkspace();
      await refreshProjects();
      void navigate('/');
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
      setBusyAction(null);
    }
  };

  return (
    <div className="workflow-page workflow-page--wide">
      <header className="page-header"><div><p className="eyebrow">Governance · Local operations</p><h1>Operations & audit</h1><p>Kelola backup, restore, diagnostics, retention, dan jejak perubahan proyek pada mesin pengguna.</p></div><StatusBadge tone="success"><LockKeyhole size={13} /> Local-only</StatusBadge></header>

      {localError && <div className="inline-alert inline-alert--danger" role="alert"><AlertTriangle size={17} /><span>{localError}</span></div>}

      <section className="operations-summary">
        <article><span><HardDrive size={20} /></span><div><small>Klasifikasi</small><strong>{classificationLabels[project.classification]}</strong><p>Kontrol berbasis proyek, bukan klaim keamanan absolut.</p></div></article>
        <article><span><History size={20} /></span><div><small>Audit entry</small><strong>{auditEntries.length}</strong><p>Perubahan material dan artefak lokal.</p></div></article>
        <article><span><ShieldCheck size={20} /></span><div><small>Retention</small><strong>{project.retentionDays === null ? 'Manual' : `${project.retentionDays} hari`}</strong><p>Penghapusan tetap memerlukan konfirmasi.</p></div></article>
      </section>

      <div className="operations-grid">
        <section className="content-card operation-card">
          <div className="content-card__header"><div><h2>Backup & restore</h2><p>Artefak lokal menyertakan schema version dan checksum.</p></div><DatabaseBackup size={19} /></div>
          <div className="operation-card__body">
            <div className="operation-action"><span><FileArchive size={20} /></span><div><strong>Buat backup proyek</strong><p>Simpan database, snapshot, hasil, report, chat history, dan manifest proyek.</p></div><Button size="small" variant="secondary" disabled={Boolean(busyAction)} onClick={() => void createBackup()}>{busyAction === 'backup' ? 'Membuat…' : 'Buat backup'}</Button></div>
            <div className="operation-action operation-action--restore"><span><ArchiveRestore size={20} /></span><div><strong>Pulihkan backup</strong><p>Masukkan Backup ID dari receipt. Hash dan schema diperiksa sebelum pemulihan.</p><label className="form-field"><span>Backup ID</span><input value={restoreBackupId} onChange={(event) => setRestoreBackupId(event.target.value)} placeholder="backup_…" /></label></div><Button size="small" variant="secondary" disabled={Boolean(busyAction) || !restoreBackupId.trim()} onClick={() => void restoreBackup()}>{busyAction === 'restore' ? 'Memulihkan…' : 'Pulihkan'}</Button></div>
            <div className="operation-action operation-action--restore"><span><FileUp size={20} /></span><div><strong>Impor backup portabel</strong><p>Pilih paket <code>.regusim-backup</code> dari perangkat lain. Impor tidak akan menimpa Project ID yang sudah ada.</p><div className="portable-backup-fields"><label className="form-field"><span>File backup</span><input type="file" accept=".regusim-backup,application/vnd.regusim.backup" onChange={(event) => { const file = event.currentTarget.files?.[0] ?? null; setPortableBackupFile(file); setPortableChecksum(file && backupArtifact?.fileName === file.name ? backupArtifact.sha256 : ''); }} /></label><label className="form-field"><span>SHA-256 receipt <small>(opsional)</small></span><input value={portableChecksum} onChange={(event) => setPortableChecksum(event.target.value)} placeholder="64 karakter hex" spellCheck={false} autoComplete="off" aria-invalid={!checksumValid} /><small>{checksumValid ? 'Jika diisi, checksum diverifikasi sebelum proyek dipasang.' : 'Checksum harus berisi tepat 64 karakter hex.'}</small></label></div></div><Button size="small" variant="secondary" disabled={Boolean(busyAction) || !portableBackupFile || !checksumValid} onClick={() => void importPortableBackup()}>{busyAction === 'import' ? 'Mengimpor…' : 'Impor file'}</Button></div>
            {backupArtifact && <ArtifactReceipt icon={<CheckCircle2 size={18} />} title={backupArtifact.fileName} detail={`Unduhan perangkat selesai · ${(backupArtifact.sizeBytes / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB`} hash={backupArtifact.sha256} meta={`Backup ID ${backupArtifact.backupId} · Schema ${backupArtifact.schemaVersion}`} />}
          </div>
        </section>

        <section className="content-card operation-card">
          <div className="content-card__header"><div><h2>Diagnostic bundle</h2><p>Log teknis di-redact secara default dan tidak dikirim otomatis.</p></div><Stethoscope size={19} /></div>
          <div className="operation-card__body">
            <div className="diagnostic-option"><label className="check-field"><input type="checkbox" checked={includeDocumentContent} onChange={(event) => { setIncludeDocumentContent(event.target.checked); if (!event.target.checked) setDiagnosticConsent(false); }} /><span>Sertakan isi dokumen untuk debugging parser</span></label><p>Default hanya menyertakan versi aplikasi, status runtime, error code, manifest, dan log yang sudah di-redact.</p></div>
            {includeDocumentContent && <label className="diagnostic-consent"><input type="checkbox" checked={diagnosticConsent} onChange={(event) => setDiagnosticConsent(event.target.checked)} /><span><strong>Saya memahami isi dokumen dapat bersifat sensitif.</strong> Saya menyetujui salinan konten masuk ke bundle dan akan memeriksanya sebelum dibagikan.</span></label>}
            <Button variant="secondary" icon={<Stethoscope size={17} />} disabled={Boolean(busyAction) || (includeDocumentContent && !diagnosticConsent)} onClick={() => void createDiagnostics()}>{busyAction === 'diagnostics' ? 'Membuat bundle…' : 'Buat diagnostic bundle'}</Button>
            {diagnosticArtifact && <ArtifactReceipt icon={<CheckCircle2 size={18} />} title={diagnosticArtifact.fileName} detail={`Unduhan perangkat selesai · ${(diagnosticArtifact.sizeBytes / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB`} hash={diagnosticArtifact.sha256} meta={diagnosticArtifact.includesDocumentContent ? 'Termasuk isi dokumen · periksa sebelum berbagi' : 'Tanpa isi dokumen'} />}
          </div>
        </section>
      </div>

      <section className="content-card audit-card">
        <div className="content-card__header"><div><h2>Jejak audit proyek</h2><p>Urutan terbaru, object ID, dan hash perubahan jika tersedia.</p></div><StatusBadge tone="info">{auditEntries.length} entry</StatusBadge></div>
        {auditEntries.length > 0 ? <div className="audit-timeline">{auditEntries.map((entry) => <article key={entry.id}><span className="audit-timeline__node"><History size={15} /></span><div><div><strong>{entry.action}</strong><time dateTime={entry.occurredAt}>{formatDateTime(entry.occurredAt)}</time></div><p>{entry.summary}</p><footer><span>{entry.objectType}</span><code>{entry.objectId}</code>{entry.afterHash && <><Fingerprint size={12} /><code>{entry.afterHash.slice(0, 18)}…</code></>}</footer></div></article>)}</div> : <div className="mini-empty"><History size={19} /> Backend belum menyediakan audit entries pada workspace snapshot ini.</div>}
      </section>

      <section className="danger-zone">
        <div className="danger-zone__heading"><span><FileWarning size={20} /></span><div><h2>Hapus proyek lokal</h2><p>Tindakan ini menghapus project folder sesuai kebijakan backend. Buat backup sebelum melanjutkan.</p></div></div>
        <div className="danger-zone__confirm"><label className="form-field"><span>Ketik nama proyek untuk konfirmasi: <strong>{project.name}</strong></span><input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} autoComplete="off" /></label><Button variant="danger" icon={<Trash2 size={17} />} disabled={busyAction === 'delete' || deleteConfirmation !== project.name} onClick={() => void deleteProject()}>{busyAction === 'delete' ? 'Menghapus…' : 'Hapus permanen'}</Button></div>
      </section>
    </div>
  );
}

interface ArtifactReceiptProps {
  icon: ReactNode;
  title: string;
  path?: string | null;
  detail?: string;
  hash: string;
  meta: string;
}

function ArtifactReceipt({ icon, title, path, detail, hash, meta }: ArtifactReceiptProps) {
  return <div className="artifact-receipt"><span>{icon}</span><div><strong>{title}</strong><p>{detail ?? path ?? 'Artefak tersimpan pada storage lokal backend.'}</p><small>{meta} · SHA-256 <code>{hash}</code></small></div></div>;
}
