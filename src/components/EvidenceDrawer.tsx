import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { AlertTriangle, BookOpen, FileText, X } from 'lucide-react';
import type { ReguSimApi } from '../api/ReguSimApi';
import { humanizeApiError } from '../api/ApiError';
import type { PassageRecord, SourceAnchor } from '../domain/models';
import { StatusBadge } from './StatusBadge';

interface EvidenceDrawerProps {
  api: ReguSimApi;
  projectId: string;
  anchor: SourceAnchor;
  documentTitle?: string;
  onClose: () => void;
}

export function EvidenceDrawer({ api, projectId, anchor, documentTitle, onClose }: EvidenceDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [passage, setPassage] = useState<PassageRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void api
      .getPassage(projectId, anchor.passageId, controller.signal)
      .then(setPassage)
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(humanizeApiError(caught));
      });
    return () => controller.abort();
  }, [anchor.passageId, api, projectId]);

  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog ref={dialogRef} className="panel-backdrop" onMouseDown={handleBackdrop} onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby="evidence-title">
      <aside className="side-panel evidence-drawer" onMouseDown={(event) => event.stopPropagation()}>
        <div className="side-panel__header">
          <div><p className="eyebrow">Source anchor</p><h2 id="evidence-title">Bukti dokumen</h2></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Tutup evidence"><X size={20} /></button>
        </div>
        <div className="evidence-source-meta">
          <span className="evidence-source-meta__icon"><FileText size={18} /></span>
          <div><strong>{documentTitle ?? anchor.documentId}</strong><span>{anchor.section ?? 'Bagian tidak teridentifikasi'}{anchor.page ? ` · halaman ${anchor.page}` : ''}</span></div>
          <StatusBadge tone={passage?.ocrGenerated ? 'warning' : 'success'}>{passage?.ocrGenerated ? 'Hasil OCR' : 'Teks sumber'}</StatusBadge>
        </div>
        {error ? (
          <div className="inline-alert inline-alert--danger" role="alert"><AlertTriangle size={17} /><span>{error}</span></div>
        ) : passage ? (
          <div className="evidence-passage">
            <div className="evidence-passage__hierarchy"><BookOpen size={15} /> {passage.hierarchy.join(' › ')}</div>
            <blockquote>{passage.text}</blockquote>
            <div className="evidence-passage__navigation">
              <span>Passage ID</span><code>{passage.passageId}</code>
            </div>
          </div>
        ) : (
          <div className="page-loading" role="status"><span className="loading-pulse" /><div><strong>Membuka passage</strong><p>Memeriksa anchor pada source snapshot…</p></div></div>
        )}
        <div className="data-boundary-note"><strong>Evidence mendukung fakta, bukan seluruh hasil simulasi.</strong><p>Asumsi dan hasil turunan harus tetap diberi label terpisah.</p></div>
      </aside>
    </dialog>
  );
}
