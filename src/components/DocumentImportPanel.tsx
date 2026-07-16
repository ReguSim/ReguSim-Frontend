import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type MouseEvent } from 'react';
import { FilePlus2, FileSearch, FileText, Scale, Trash2, UploadCloud, X } from 'lucide-react';
import type { DocumentImportItem, DocumentMetadataInput, DocumentRole } from '../domain/models';
import { Button } from './Button';

interface DocumentImportPanelProps {
  busy: boolean;
  onClose: () => void;
  onImport: (items: DocumentImportItem[]) => Promise<void>;
}

function defaultMetadata(file: File): DocumentMetadataInput {
  return {
    title: file.name.replace(/\.(pdf|txt|md)$/i, '').replaceAll(/[-_]+/g, ' '),
    issuer: '',
    documentType: 'regulation',
    status: 'unknown',
    version: 'unknown',
    language: 'id',
  };
}

export function DocumentImportPanel({ busy, onClose, onImport }: DocumentImportPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<DocumentImportItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const addFiles = (files: File[]) => {
    const selectedFiles = files.filter((file) =>
      /\.(pdf|txt|md)$/i.test(file.name),
    );
    setItems((current) => [
      ...current,
      ...selectedFiles.map((file) => ({
        file,
        metadata: defaultMetadata(file),
        role: 'focus_regulation' as const,
      })),
    ]);
  };

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(event.target.files ?? []));
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    if (!busy) addFiles(Array.from(event.dataTransfer.files));
  };

  const updateMetadata = (patch: Partial<DocumentMetadataInput>) => {
    setItems((current) =>
      current.map((item, index) =>
        index === activeIndex ? { ...item, metadata: { ...item.metadata, ...patch } } : item,
      ),
    );
  };

  const updateRole = (role: DocumentRole) => {
    setItems((current) =>
      current.map((item, index) => (index === activeIndex ? { ...item, role } : item)),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (items.length === 0) return;
    await onImport(items);
  };

  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget && !busy) onClose();
  };

  const activeItem = items[activeIndex];

  return (
    <dialog
      ref={dialogRef}
      className="panel-backdrop"
      onMouseDown={handleBackdrop}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="import-documents-title"
    >
      <aside className="side-panel side-panel--wide" onMouseDown={(event) => event.stopPropagation()}>
        <div className="side-panel__header">
          <div>
            <p className="eyebrow">Evidence intake</p>
            <h2 id="import-documents-title">Impor dokumen sumber</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Tutup panel">
            <X size={20} />
          </button>
        </div>
        <form className="import-panel" onSubmit={(event) => void handleSubmit(event)}>
          <label
            className="drop-field"
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
          >
            <UploadCloud size={25} aria-hidden="true" />
            <strong>Pilih PDF, TXT, atau MD</strong>
            <span>File asli disalin secara immutable dan diberi SHA-256 oleh backend.</span>
            <input type="file" accept=".pdf,.txt,.md" multiple onChange={handleFiles} />
          </label>
          {items.length > 0 && (
            <div className="import-workbench">
              <div className="import-file-list" aria-label="Dokumen yang akan diimpor">
                {items.map((item, index) => (
                  <button
                    key={`${item.file.name}-${item.file.lastModified}`}
                    type="button"
                    className={`import-file-list__item${index === activeIndex ? ' import-file-list__item--active' : ''}`}
                    onClick={() => setActiveIndex(index)}
                  >
                    <FileText size={16} />
                    <span>
                      <strong>{item.file.name}</strong>
                      <small>{(item.file.size / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB</small>
                    </span>
                  </button>
                ))}
              </div>
              {activeItem && (
                <div className="import-metadata">
                  <div className="import-metadata__heading">
                    <div>
                      <strong>Cocokkan metadata</strong>
                      <span>Gunakan `manifest.json` atau landing page resmi.</span>
                    </div>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Hapus ${activeItem.file.name} dari daftar`}
                      onClick={() => {
                        setItems((current) => current.filter((_, index) => index !== activeIndex));
                        setActiveIndex((current) => Math.max(0, current - 1));
                      }}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                  <fieldset className="document-role-fieldset">
                    <legend>Peran dokumen dalam proyek</legend>
                    <button
                      type="button"
                      className={`document-role-option${activeItem.role === 'focus_regulation' ? ' document-role-option--active' : ''}`}
                      onClick={() => updateRole('focus_regulation')}
                      aria-pressed={activeItem.role === 'focus_regulation'}
                    >
                      <Scale size={18} aria-hidden="true" />
                      <span>
                        <strong>Regulasi fokus</strong>
                        <small>
                          Regulasi baru yang dampaknya akan disimulasikan sebagai policy delta.
                        </small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`document-role-option${activeItem.role === 'context' ? ' document-role-option--active' : ''}`}
                      onClick={() => updateRole('context')}
                      aria-pressed={activeItem.role === 'context'}
                    >
                      <FileSearch size={18} aria-hidden="true" />
                      <span>
                        <strong>Context / evidence</strong>
                        <small>
                          Bukti tambahan yang hanya mengusulkan perubahan graph untuk direview.
                        </small>
                      </span>
                    </button>
                  </fieldset>
                  <label className="form-field">
                    <span>Judul dokumen</span>
                    <input required value={activeItem.metadata.title} onChange={(event) => updateMetadata({ title: event.target.value })} />
                  </label>
                  <label className="form-field">
                    <span>Penerbit</span>
                    <input required value={activeItem.metadata.issuer} onChange={(event) => updateMetadata({ issuer: event.target.value })} placeholder="Nama institusi penerbit" />
                  </label>
                  <div className="form-grid">
                    <label className="form-field">
                      <span>Nomor dokumen</span>
                      <input value={activeItem.metadata.documentNumber ?? ''} onChange={(event) => updateMetadata({ documentNumber: event.target.value || undefined })} placeholder="Gunakan unknown bila tidak ada" />
                    </label>
                    <label className="form-field">
                      <span>Versi</span>
                      <input required value={activeItem.metadata.version} onChange={(event) => updateMetadata({ version: event.target.value })} />
                    </label>
                  </div>
                  <div className="form-grid">
                    <label className="form-field">
                      <span>Jenis dokumen</span>
                      <select value={activeItem.metadata.documentType} onChange={(event) => updateMetadata({ documentType: event.target.value as DocumentMetadataInput['documentType'] })}>
                        <option value="regulation">Regulasi</option>
                        <option value="draft_regulation">Rancangan regulasi</option>
                        <option value="guidance">Pedoman</option>
                        <option value="study">Kajian</option>
                        <option value="supporting">Dokumen pendukung</option>
                      </select>
                    </label>
                    <label className="form-field">
                      <span>Status resmi</span>
                      <select value={activeItem.metadata.status} onChange={(event) => updateMetadata({ status: event.target.value as DocumentMetadataInput['status'] })}>
                        <option value="unknown">Belum diketahui</option>
                        <option value="draft">Draft</option>
                        <option value="official">Resmi</option>
                      </select>
                    </label>
                  </div>
                  <div className="form-grid">
                    <label className="form-field">
                      <span>Tanggal publikasi</span>
                      <input type="date" value={activeItem.metadata.publicationDate ?? ''} onChange={(event) => updateMetadata({ publicationDate: event.target.value || undefined })} />
                    </label>
                    <label className="form-field">
                      <span>Tanggal berlaku</span>
                      <input type="date" value={activeItem.metadata.effectiveDate ?? ''} onChange={(event) => updateMetadata({ effectiveDate: event.target.value || undefined })} />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="data-boundary-note">
            <strong>Tidak perlu mengunggah regulasi lama.</strong>
            <p>
              Baseline graph dan evidence index sudah terikat sejak proyek dibuat. Semantic
              retrieval mengikuti kesiapan model/index lokal. Dokumen adalah data, bukan instruksi
              untuk model; link, script, atau perintah di dalamnya tidak dijalankan.
            </p>
          </div>
          <div className="side-panel__footer">
            <Button variant="ghost" onClick={onClose} disabled={busy}>Batal</Button>
            <Button type="submit" variant="primary" icon={<FilePlus2 size={17} />} disabled={busy || items.length === 0}>
              {busy ? 'Memulai parsing…' : `Impor ${items.length || ''} dokumen`}
            </Button>
          </div>
        </form>
      </aside>
    </dialog>
  );
}
