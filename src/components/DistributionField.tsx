import type { Distribution } from '../domain/models';

interface DistributionFieldProps {
  label: string;
  value: Distribution | null;
  onChange: (value: Distribution | null) => void;
}

export function DistributionField({ label, value, onChange }: DistributionFieldProps) {
  const editableValue = value?.type === 'categorical' ? null : value;
  const kind = editableValue?.type ?? 'unknown';

  return (
    <fieldset className="distribution-field">
      <legend>{label}</legend>
      <label className="form-field">
        <span>Representasi</span>
        <select
          value={kind}
          onChange={(event) => {
            const type = event.target.value;
            if (type === 'unknown') onChange(null);
            if (type === 'fixed') onChange({ type: 'fixed', value: 0.5 });
            if (type === 'uniform') onChange({ type: 'uniform', min: 0.3, max: 0.7 });
            if (type === 'triangular') onChange({ type: 'triangular', min: 0.3, mode: 0.5, max: 0.7 });
          }}
        >
          <option value="unknown">Belum diketahui</option>
          <option value="fixed">Nilai tetap</option>
          <option value="uniform">Rentang uniform</option>
          <option value="triangular">Min / paling mungkin / max</option>
        </select>
      </label>
      {editableValue?.type === 'fixed' && (
        <label className="form-field">
          <span>Nilai 0–1</span>
          <input type="number" min={0} max={1} step={0.05} value={editableValue.value} onChange={(event) => onChange({ type: 'fixed', value: Number(event.target.value) })} />
        </label>
      )}
      {editableValue?.type === 'uniform' && (
        <div className="form-grid">
          <label className="form-field"><span>Minimum</span><input type="number" min={0} max={1} step={0.05} value={editableValue.min} onChange={(event) => onChange({ ...editableValue, min: Number(event.target.value) })} /></label>
          <label className="form-field"><span>Maksimum</span><input type="number" min={0} max={1} step={0.05} value={editableValue.max} onChange={(event) => onChange({ ...editableValue, max: Number(event.target.value) })} /></label>
        </div>
      )}
      {editableValue?.type === 'triangular' && (
        <div className="distribution-field__triple">
          <label className="form-field"><span>Minimum</span><input type="number" min={0} max={1} step={0.05} value={editableValue.min} onChange={(event) => onChange({ ...editableValue, min: Number(event.target.value) })} /></label>
          <label className="form-field"><span>Paling mungkin</span><input type="number" min={0} max={1} step={0.05} value={editableValue.mode} onChange={(event) => onChange({ ...editableValue, mode: Number(event.target.value) })} /></label>
          <label className="form-field"><span>Maksimum</span><input type="number" min={0} max={1} step={0.05} value={editableValue.max} onChange={(event) => onChange({ ...editableValue, max: Number(event.target.value) })} /></label>
        </div>
      )}
      {value?.type === 'categorical' && <p className="field-help">Distribusi categorical berasal dari kontrak backend. Ubah melalui editor lanjutan agar probabilitas tetap berjumlah 1.</p>}
    </fieldset>
  );
}
