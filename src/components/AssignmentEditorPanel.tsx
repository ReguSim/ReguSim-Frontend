import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Save, X } from 'lucide-react';
import { stateLabels } from '../domain/labels';
import type { AssignmentRecord, ObligationRecord } from '../domain/models';
import { Button } from './Button';

interface AssignmentEditorPanelProps {
  assignment: AssignmentRecord;
  assignments: AssignmentRecord[];
  obligations: ObligationRecord[];
  busy: boolean;
  onClose: () => void;
  onSave: (assignment: AssignmentRecord) => Promise<void>;
}

export function AssignmentEditorPanel({ assignment, assignments, obligations, busy, onClose, onSave }: AssignmentEditorPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(() => structuredClone(assignment));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSave({ ...draft, provenance: 'analyst', evidenceIds: [] });
  };
  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget && !busy) onClose();
  };
  const availablePrerequisites = assignments.filter(({ id }) => id !== draft.id);

  return <dialog ref={dialogRef} className="panel-backdrop" onMouseDown={handleBackdrop} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }} aria-labelledby="assignment-editor-title"><aside className="side-panel" onMouseDown={(event) => event.stopPropagation()}><div className="side-panel__header"><div><p className="eyebrow">Actor–obligation assignment</p><h2 id="assignment-editor-title">Edit assignment</h2></div><button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Tutup editor"><X size={20} /></button></div><form className="form-stack" onSubmit={(event) => void submit(event)}><label className="form-field"><span>Initial state</span><select value={draft.initialState} onChange={(event) => setDraft((current) => ({ ...current, initialState: event.target.value as AssignmentRecord['initialState'] }))}>{Object.entries(stateLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><fieldset className="assignment-prerequisites"><legend>Mandatory prerequisites</legend>{availablePrerequisites.length > 0 ? availablePrerequisites.map((item) => <label className="check-field" key={item.id}><input type="checkbox" checked={draft.mandatoryPrerequisiteIds.includes(item.id)} onChange={(event) => setDraft((current) => ({ ...current, mandatoryPrerequisiteIds: event.target.checked ? [...current.mandatoryPrerequisiteIds, item.id] : current.mandatoryPrerequisiteIds.filter((id) => id !== item.id) }))} /><span>{obligations.find(({ id }) => id === item.obligationId)?.name ?? item.obligationId}</span></label>) : <p>Tidak ada assignment lain yang dapat menjadi prerequisite.</p>}</fieldset><label className="check-field"><input type="checkbox" checked={draft.exemptionConfirmed} onChange={(event) => setDraft((current) => ({ ...current, exemptionConfirmed: event.target.checked }))} /><span>Pengecualian sudah dikonfirmasi analis</span></label><div className="data-boundary-note"><strong>Perubahan assignment adalah input analis.</strong><p>Provenance evidence lama tidak dipakai untuk mengklaim perubahan ini sebagai fakta dokumen.</p></div><div className="side-panel__footer"><Button variant="ghost" onClick={onClose}>Batal</Button><Button type="submit" variant="primary" icon={<Save size={17} />} disabled={busy}>Simpan assignment</Button></div></form></aside></dialog>;
}
