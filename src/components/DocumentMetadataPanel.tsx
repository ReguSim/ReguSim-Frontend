import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Save, X } from 'lucide-react';
import type { DocumentMetadataInput, DocumentRecord } from '../domain/models';
import { Button } from './Button';

interface DocumentMetadataPanelProps {
  document: DocumentRecord;
  busy: boolean;
  onClose: () => void;
  onSave: (metadata: DocumentMetadataInput) => Promise<void>;
}

export function DocumentMetadataPanel({ document, busy, onClose, onSave }: DocumentMetadataPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [metadata, setMetadata] = useState<DocumentMetadataInput>({
    title: document.title,
    issuer: document.issuer,
    documentNumber: document.documentNumber,
    documentType: document.documentType,
    status: document.status,
    version: document.version,
    language: document.language,
    publicationDate: document.publicationDate,
    effectiveDate: document.effectiveDate,
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSave(metadata);
  };

  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget && !busy) onClose();
  };

  return (
    <dialog ref={dialogRef} className="panel-backdrop" onMouseDown={handleBackdrop} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }} aria-labelledby="metadata-title">
      <aside className="side-panel" onMouseDown={(event) => event.stopPropagation()}>
        <div className="side-panel__header">
          <div><p className="eyebrow">Metadata & versioning</p><h2 id="metadata-title">Tinjau metadata</h2></div>
          <button className="icon-button" type="button" onClick={onClose} disabled={busy} aria-label="Tutup panel"><X size={20} /></button>
        </div>
        <form className="form-stack" onSubmit={(event) => void handleSubmit(event)}>
          <label className="form-field"><span>Judul</span><input required value={metadata.title} onChange={(event) => setMetadata((current) => ({ ...current, title: event.target.value }))} /></label>
          <label className="form-field"><span>Penerbit</span><input required value={metadata.issuer} onChange={(event) => setMetadata((current) => ({ ...current, issuer: event.target.value }))} /></label>
          <div className="form-grid">
            <label className="form-field"><span>Nomor</span><input value={metadata.documentNumber ?? ''} onChange={(event) => setMetadata((current) => ({ ...current, documentNumber: event.target.value || undefined }))} /></label>
            <label className="form-field"><span>Versi</span><input required value={metadata.version} onChange={(event) => setMetadata((current) => ({ ...current, version: event.target.value }))} /></label>
          </div>
          <div className="form-grid">
            <label className="form-field"><span>Status</span><select value={metadata.status} onChange={(event) => setMetadata((current) => ({ ...current, status: event.target.value as DocumentMetadataInput['status'] }))}><option value="unknown">Belum diketahui</option><option value="draft">Draft</option><option value="official">Resmi</option></select></label>
            <label className="form-field"><span>Bahasa</span><input value={metadata.language} onChange={(event) => setMetadata((current) => ({ ...current, language: event.target.value }))} /></label>
          </div>
          <div className="form-grid">
            <label className="form-field"><span>Publikasi</span><input type="date" value={metadata.publicationDate ?? ''} onChange={(event) => setMetadata((current) => ({ ...current, publicationDate: event.target.value || undefined }))} /></label>
            <label className="form-field"><span>Berlaku</span><input type="date" value={metadata.effectiveDate ?? ''} onChange={(event) => setMetadata((current) => ({ ...current, effectiveDate: event.target.value || undefined }))} /></label>
          </div>
          <div className="data-boundary-note"><strong>Versi tidak boleh tercampur diam-diam.</strong><p>Perubahan metadata dicatat terpisah dari salinan sumber immutable.</p></div>
          <div className="side-panel__footer"><Button variant="ghost" onClick={onClose}>Batal</Button><Button type="submit" variant="primary" icon={<Save size={17} />} disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan metadata'}</Button></div>
        </form>
      </aside>
    </dialog>
  );
}
