import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { useReguSim } from '../app/useReguSim';

export function GlobalFeedback() {
  const { error, notice, dismissError, dismissNotice } = useReguSim();

  if (!error && !notice) return null;
  const isError = Boolean(error);

  return (
    <div className={`global-feedback ${isError ? 'global-feedback--error' : 'global-feedback--notice'}`} role={isError ? 'alert' : 'status'}>
      {isError ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
      <span>{error ?? notice}</span>
      <button
        type="button"
        className="icon-button"
        onClick={isError ? dismissError : dismissNotice}
        aria-label="Tutup pemberitahuan"
      >
        <X size={17} />
      </button>
    </div>
  );
}
