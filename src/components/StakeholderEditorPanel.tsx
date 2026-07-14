import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Save, X } from 'lucide-react';
import type { StakeholderCard } from '../domain/models';
import { withCanonicalStakeholderAttributes } from '../domain/factorCatalog';
import { Button } from './Button';
import { DistributionField } from './DistributionField';

const roleOptions: Array<{
  value: StakeholderCard['roles'][number];
  label: string;
}> = [
  { value: 'regulator', label: 'Regulator' },
  { value: 'supervisor', label: 'Pengawas' },
  { value: 'implementer', label: 'Pelaksana' },
  { value: 'regulated_entity', label: 'Pihak wajib patuh' },
  { value: 'intermediary', label: 'Intermediary' },
  { value: 'dependency_provider', label: 'Penyedia dependency' },
  { value: 'affected_group', label: 'Kelompok terdampak' },
];

interface StakeholderEditorPanelProps {
  stakeholder: StakeholderCard;
  mode?: 'create' | 'edit';
  busy: boolean;
  onClose: () => void;
  onSave: (stakeholder: StakeholderCard) => Promise<void>;
}

export function StakeholderEditorPanel({
  stakeholder,
  mode = 'edit',
  busy,
  onClose,
  onSave,
}: StakeholderEditorPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(() => ({
    ...structuredClone(stakeholder),
    attributes: withCanonicalStakeholderAttributes(stakeholder.attributes),
  }));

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
    await onSave(draft);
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
      aria-labelledby="stakeholder-editor-title"
    >
      <aside
        className="side-panel side-panel--wide"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="side-panel__header">
          <div>
            <p className="eyebrow">Human-confirmed model</p>
            <h2 id="stakeholder-editor-title">
              {mode === 'create' ? 'Tambah stakeholder' : 'Edit stakeholder'}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup editor"
          >
            <X size={20} />
          </button>
        </div>
        <form className="form-stack" onSubmit={(event) => void handleSubmit(event)}>
          <div className="form-grid">
            <label className="form-field">
              <span>Nama</span>
              <input
                required
                value={draft.name}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </label>
            <label className="form-field">
              <span>Alias (pisahkan koma)</span>
              <input
                value={draft.aliases.join(', ')}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    aliases: event.target.value
                      .split(',')
                      .map((alias) => alias.trim())
                      .filter(Boolean),
                  }))
                }
              />
            </label>
          </div>
          <div className="form-grid">
            <label className="form-field">
              <span>Sektor</span>
              <input
                value={draft.sector}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    sector: event.target.value,
                  }))
                }
              />
            </label>
            <label className="form-field">
              <span>Yurisdiksi</span>
              <input
                value={draft.jurisdiction}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    jurisdiction: event.target.value,
                  }))
                }
              />
            </label>
          </div>
          <label className="form-field">
            <span>Jenis entitas</span>
            <select
              value={draft.type}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  type: event.target.value as StakeholderCard['type'],
                }))
              }
            >
              <option value="institution">Institusi</option>
              <option value="industry">Industri/usaha</option>
              <option value="vendor">Penyedia dependency</option>
              <option value="public_group">Kelompok publik</option>
            </select>
          </label>
          <fieldset className="assignment-prerequisites">
            <legend>Peran dalam model</legend>
            {roleOptions.map((role) => (
              <label className="check-field" key={role.value}>
                <input
                  type="checkbox"
                  checked={draft.roles.includes(role.value)}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      roles: event.target.checked
                        ? [...current.roles, role.value]
                        : current.roles.filter((value) => value !== role.value),
                    }))
                  }
                />
                <span>{role.label}</span>
              </label>
            ))}
          </fieldset>
          <div className="attribute-editor-grid">
            {draft.attributes.map((attribute) => (
              <DistributionField
                key={attribute.key}
                label={attribute.label}
                value={attribute.distribution}
                onChange={(distribution) =>
                  setDraft((current) => ({
                    ...current,
                    attributes: current.attributes.map((item) =>
                      item.key === attribute.key
                        ? {
                            ...item,
                            distribution,
                            provenance: distribution ? 'analyst' : 'unknown',
                            confidence: distribution ? (item.confidence ?? 0.5) : null,
                            evidenceIds: distribution ? item.evidenceIds : [],
                            note: distribution
                              ? (item.note ?? 'Distribusi diisi analis; perlu review domain.')
                              : 'Belum diketahui; rule-set fallback berlaku sampai direview.',
                          }
                        : item,
                    ),
                  }))
                }
              />
            ))}
          </div>
          <div className="data-boundary-note">
            <strong>`Unknown` adalah nilai yang valid.</strong>
            <p>
              Gunakan rentang asumsi dengan rationale; jangan mengubah ketidakpastian menjadi angka
              pasti.
            </p>
          </div>
          <div className="side-panel__footer">
            <Button variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon={<Save size={17} />}
              disabled={busy || draft.roles.length === 0}
            >
              {busy ? 'Menyimpan…' : mode === 'create' ? 'Tambah stakeholder' : 'Simpan versi baru'}
            </Button>
          </div>
        </form>
      </aside>
    </dialog>
  );
}
