import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { FolderPlus, X } from 'lucide-react';
import type { CreateProjectInput, ProjectSummary } from '../domain/models';
import { Button } from './Button';

interface NewProjectPanelProps {
  busy: boolean;
  onClose: () => void;
  onCreate: (input: CreateProjectInput) => Promise<ProjectSummary>;
}

const initialForm: CreateProjectInput = {
  name: '',
  policyQuestion: '',
  classification: 'public',
  retentionDays: 365,
};

export function NewProjectPanel({ busy, onClose, onCreate }: NewProjectPanelProps) {
  const [form, setForm] = useState(initialForm);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onCreate(form);
  };

  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="panel-backdrop"
      onMouseDown={handleBackdrop}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-labelledby="new-project-title"
    >
      <aside
        className="side-panel"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="side-panel__header">
          <div>
            <p className="eyebrow">Proyek analisis baru</p>
            <h2 id="new-project-title">Tetapkan ruang lingkup</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Tutup panel">
            <X size={20} />
          </button>
        </div>
        <form className="form-stack" onSubmit={(event) => void handleSubmit(event)}>
          <label className="form-field">
            <span>Nama proyek</span>
            <input
              required
              maxLength={160}
              autoFocus
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              placeholder="Contoh: Pelaporan insiden layanan digital"
            />
          </label>
          <label className="form-field">
            <span>Pertanyaan kebijakan</span>
            <textarea
              required
              rows={5}
              maxLength={3000}
              value={form.policyQuestion}
              onChange={(event) =>
                setForm((current) => ({ ...current, policyQuestion: event.target.value }))
              }
              placeholder="Apa yang ingin dieksplorasi dari implementasi regulasi ini?"
            />
            <small>Gunakan pertanyaan yang dapat dijawab melalui skenario, asumsi, dan evidence.</small>
          </label>
          <div className="form-grid">
            <label className="form-field">
              <span>Klasifikasi data</span>
              <select
                value={form.classification}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    classification: event.target.value as CreateProjectInput['classification'],
                  }))
                }
              >
                <option value="public">Publik</option>
                <option value="internal">Internal</option>
                <option value="confidential">Rahasia</option>
                <option value="restricted">Terbatas</option>
              </select>
            </label>
            <label className="form-field">
              <span>Retensi (hari)</span>
              <input
                type="number"
                min={1}
                max={3650}
                value={form.retentionDays ?? ''}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    retentionDays: event.target.value ? Number(event.target.value) : null,
                  }))
                }
              />
            </label>
          </div>
          <div className="data-boundary-note">
            <strong>Baseline graph dan evidence index langsung terikat.</strong>
            <p>
              Proyek baru otomatis mengikat snapshot context pack versioned. Pencarian lexical
              langsung tersedia; semantic retrieval mengikuti kesiapan model/index lokal. Anda
              cukup memasukkan regulasi baru sebagai fokus.
            </p>
          </div>
          <div className="data-boundary-note">
            <strong>Untuk pilot, gunakan dokumen publik atau nonrahasia.</strong>
            <p>Pemrosesan lokal mengurangi perpindahan data, tetapi bukan jaminan zero leakage.</p>
          </div>
          <div className="side-panel__footer">
            <Button variant="ghost" onClick={onClose}>Batal</Button>
            <Button type="submit" variant="primary" icon={<FolderPlus size={17} />} disabled={busy}>
              {busy ? 'Membuat proyek…' : 'Buat proyek'}
            </Button>
          </div>
        </form>
      </aside>
    </dialog>
  );
}
