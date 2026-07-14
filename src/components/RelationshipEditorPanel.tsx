import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Save, X } from 'lucide-react';
import type { Relationship, StakeholderCard } from '../domain/models';
import { prepareRelationshipForSave } from '../domain/editorInputs';
import { Button } from './Button';
import { DistributionField } from './DistributionField';

interface RelationshipEditorPanelProps {
  relationship: Relationship;
  mode?: 'create' | 'edit';
  stakeholders: StakeholderCard[];
  busy: boolean;
  onClose: () => void;
  onSave: (relationship: Relationship) => Promise<void>;
}

export function RelationshipEditorPanel({
  relationship,
  mode = 'edit',
  stakeholders,
  busy,
  onClose,
  onSave,
}: RelationshipEditorPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(() => structuredClone(relationship));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget && !busy) onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSave(prepareRelationshipForSave(draft));
  };

  return (
    <dialog
      ref={dialogRef}
      className="panel-backdrop"
      onMouseDown={handleBackdrop}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="relationship-editor-title"
    >
      <aside className="side-panel" onMouseDown={(event) => event.stopPropagation()}>
        <div className="side-panel__header">
          <div>
            <p className="eyebrow">Dependency model</p>
            <h2 id="relationship-editor-title">
              {mode === 'create' ? 'Tambah relasi' : 'Edit relasi'}
            </h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Tutup editor">
            <X size={20} />
          </button>
        </div>
        <form className="form-stack" onSubmit={(event) => void handleSubmit(event)}>
          <label className="form-field">
            <span>Sumber</span>
            <select
              value={draft.sourceId}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  sourceId: event.target.value,
                }))
              }
            >
              {stakeholders.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Jenis relasi</span>
            <select
              value={draft.type}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  type: event.target.value as Relationship['type'],
                }))
              }
            >
              <option value="regulates">Mengatur</option>
              <option value="supervises">Mengawasi</option>
              <option value="depends_on">Bergantung pada</option>
              <option value="supplies">Menyediakan kepada</option>
              <option value="reports_to">Melapor kepada</option>
              <option value="represents">Mewakili</option>
              <option value="affects">Memengaruhi</option>
              <option value="competes_with">Bersaing dengan</option>
              <option value="shares_infrastructure_with">Berbagi infrastruktur</option>
              <option value="receives_service_from">Menerima layanan dari</option>
            </select>
          </label>
          <label className="form-field">
            <span>Target</span>
            <select
              value={draft.targetId}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  targetId: event.target.value,
                }))
              }
            >
              {stakeholders.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <DistributionField
            label="Kekuatan relasi"
            value={draft.strength}
            onChange={(strength) => {
              if (strength) setDraft((current) => ({ ...current, strength }));
            }}
          />
          <label className="form-field">
            <span>Rationale / provenance note</span>
            <textarea
              rows={3}
              value={draft.rationale ?? ''}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  rationale: event.target.value,
                }))
              }
              placeholder="Jelaskan dasar strength dan evidence yang masih perlu dikonfirmasi."
            />
          </label>
          <label className="form-field">
            <span>Confidence: {Math.round(draft.confidence * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={draft.confidence}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  confidence: Number(event.target.value),
                }))
              }
            />
          </label>
          <label className="check-field">
            <input
              type="checkbox"
              checked={draft.bidirectional}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  bidirectional: event.target.checked,
                }))
              }
            />
            <span>Berlaku dua arah</span>
          </label>
          <div className="data-boundary-note">
            <strong>Perubahan membuat model evidence kembali draft.</strong>
            <p>Bekukan snapshot baru sebelum menjalankan simulation batch berikutnya.</p>
          </div>
          <div className="side-panel__footer">
            <Button variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon={<Save size={17} />}
              disabled={busy || draft.sourceId === draft.targetId || !draft.rationale?.trim()}
            >
              {mode === 'create' ? 'Tambah relasi' : 'Simpan relasi'}
            </Button>
          </div>
        </form>
      </aside>
    </dialog>
  );
}
