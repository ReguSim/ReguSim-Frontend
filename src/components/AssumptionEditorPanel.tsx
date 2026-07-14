import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Save, X } from 'lucide-react';
import { canonicalScenarioParameters, canonicalStakeholderFactors } from '../domain/factorCatalog';
import type { AssumptionEntry, Scenario, StakeholderCard } from '../domain/models';
import { Button } from './Button';
import { DistributionField } from './DistributionField';

type CanonicalAssumptionScope = Extract<AssumptionEntry['scope'], 'stakeholder' | 'scenario'>;

interface AssumptionEditorPanelProps {
  stakeholders: StakeholderCard[];
  scenario: Scenario | null;
  existingAssumptions: AssumptionEntry[];
  defaultStakeholderId?: string;
  busy: boolean;
  onClose: () => void;
  onSave: (assumption: AssumptionEntry) => Promise<void>;
}

export function AssumptionEditorPanel({
  stakeholders,
  scenario,
  existingAssumptions,
  defaultStakeholderId,
  busy,
  onClose,
  onSave,
}: AssumptionEditorPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [scope, setScope] = useState<CanonicalAssumptionScope>('stakeholder');
  const [objectId, setObjectId] = useState(defaultStakeholderId ?? stakeholders[0]?.id ?? '');
  const [label, setLabel] = useState('');
  const [rationale, setRationale] = useState('');
  const [confidence, setConfidence] = useState(0.5);
  const [distribution, setDistribution] = useState<AssumptionEntry['value']>({
    type: 'uniform',
    min: 0.3,
    max: 0.7,
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const scopeOptions =
    scope === 'stakeholder'
      ? stakeholders.map(({ id, name }) => ({ id, label: name }))
      : scenario
        ? [{ id: scenario.id, label: scenario.name }]
        : [];

  const usedKeys = new Set(
    existingAssumptions
      .filter((assumption) => assumption.scope === scope && assumption.objectId === objectId)
      .map((assumption) => assumption.label),
  );
  const keyOptions = (
    scope === 'stakeholder'
      ? canonicalStakeholderFactors.map(([key, optionLabel]) => ({
          key,
          label: optionLabel,
        }))
      : canonicalScenarioParameters
  ).filter(({ key }) => !usedKeys.has(key));
  const selectedKey = keyOptions.some(({ key }) => key === label)
    ? label
    : (keyOptions[0]?.key ?? '');

  const changeScope = (nextScope: CanonicalAssumptionScope) => {
    setScope(nextScope);
    setLabel('');
    const nextOptions = nextScope === 'stakeholder' ? stakeholders : scenario ? [scenario] : [];
    setObjectId(nextOptions[0]?.id ?? '');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!objectId || typeof distribution === 'string' || typeof distribution === 'number') return;
    await onSave({
      id: globalThis.crypto.randomUUID(),
      scope,
      objectId,
      label: selectedKey,
      value: distribution,
      provenance: 'analyst',
      rationale: rationale.trim(),
      evidenceIds: [],
      confidence,
      owner: 'Analis lokal',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget && !busy) onClose();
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
      aria-labelledby="assumption-editor-title"
    >
      <aside className="side-panel" onMouseDown={(event) => event.stopPropagation()}>
        <div className="side-panel__header">
          <div>
            <p className="eyebrow">Explicit uncertainty</p>
            <h2 id="assumption-editor-title">Tambah asumsi</h2>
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
        <form className="form-stack" onSubmit={(event) => void submit(event)}>
          <div className="form-grid">
            <label className="form-field">
              <span>Scope</span>
              <select
                value={scope}
                onChange={(event) => changeScope(event.target.value as CanonicalAssumptionScope)}
              >
                <option value="stakeholder">Stakeholder</option>
                <option value="scenario">Skenario</option>
              </select>
            </label>
            <label className="form-field">
              <span>Objek</span>
              <select
                required
                value={objectId}
                onChange={(event) => {
                  setObjectId(event.target.value);
                  setLabel('');
                }}
              >
                {scopeOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="form-field">
            <span>Input kanonis</span>
            <select required value={selectedKey} onChange={(event) => setLabel(event.target.value)}>
              {keyOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {keyOptions.length === 0 && (
            <p className="field-help">
              Semua input kanonis pada objek ini sudah memiliki assumption aktif. Edit nilai melalui
              kartu stakeholder atau skenario.
            </p>
          )}
          <DistributionField
            label="Rentang nilai"
            value={typeof distribution === 'object' ? distribution : null}
            onChange={(value) => value && setDistribution(value)}
          />
          <label className="form-field">
            <span>Confidence: {Math.round(confidence * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={confidence}
              onChange={(event) => setConfidence(Number(event.target.value))}
            />
          </label>
          <label className="form-field">
            <span>Rationale</span>
            <textarea
              required
              rows={3}
              value={rationale}
              onChange={(event) => setRationale(event.target.value)}
              placeholder="Jelaskan mengapa rentang ini dipilih dan siapa yang harus memvalidasi."
            />
          </label>
          <div className="data-boundary-note">
            <strong>Asumsi bukan evidence.</strong>
            <p>
              Entry mengubah input kanonis yang benar-benar disampling; key bebas dan rule ad hoc
              ditolak fail-closed.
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
              disabled={busy || !selectedKey || !rationale.trim() || !objectId}
            >
              Tambah asumsi
            </Button>
          </div>
        </form>
      </aside>
    </dialog>
  );
}
