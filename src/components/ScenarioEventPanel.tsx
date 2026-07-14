import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { CalendarPlus, X } from 'lucide-react';
import type { ObligationRecord, ScenarioEvent, StakeholderCard } from '../domain/models';
import { Button } from './Button';

interface ScenarioEventPanelProps {
  startDate: string;
  horizonDays: number;
  stakeholders: StakeholderCard[];
  obligations: ObligationRecord[];
  onClose: () => void;
  onAdd: (event: ScenarioEvent) => void;
}

const eventLabels: Record<ScenarioEvent['type'], string> = {
  regulation_published: 'Ketentuan diumumkan',
  consultation_opened: 'Konsultasi dibuka',
  guidance_issued: 'Pedoman diterbitkan',
  deadline_approaching: 'Tenggat mendekat',
  effective_date_reached: 'Tanggal berlaku tercapai',
  enforcement_notice: 'Pemberitahuan pengawasan',
  sanction_applied: 'Konsekuensi diterapkan',
  budget_approved: 'Anggaran disetujui',
  vendor_ready: 'Vendor siap',
  vendor_delayed: 'Vendor terlambat',
  system_failure: 'Gangguan sistem',
  peer_adoption_signal: 'Sinyal adopsi sejawat',
  public_concern_signal: 'Sinyal perhatian publik',
  exemption_granted: 'Pengecualian diberikan',
  external_shock: 'Gangguan eksternal',
};

export function ScenarioEventPanel({
  startDate,
  horizonDays,
  stakeholders,
  obligations,
  onClose,
  onAdd,
}: ScenarioEventPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<ScenarioEvent['type']>('guidance_issued');
  const [atDay, setAtDay] = useState(Math.min(30, horizonDays));
  const [sourceStakeholderId, setSourceStakeholderId] = useState(stakeholders[0]?.id ?? '');
  const [targetStakeholderId, setTargetStakeholderId] = useState(stakeholders[1]?.id ?? stakeholders[0]?.id ?? '');
  const [targetObligationId, setTargetObligationId] = useState(obligations[0]?.id ?? '');
  const [severity, setSeverity] = useState(0.5);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const eventDate = useMemo(() => {
    const date = new Date(`${startDate}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + atDay);
    return date.toISOString().slice(0, 10);
  }, [atDay, startDate]);

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    onAdd({
      id: globalThis.crypto.randomUUID(),
      type,
      date: eventDate,
      label: eventLabels[type],
      provenance: 'analyst',
      evidenceIds: [],
      confidence: 0.5,
      sourceStakeholderId: sourceStakeholderId || undefined,
      targetStakeholderIds: targetStakeholderId ? [targetStakeholderId] : [],
      targetObligationIds: targetObligationId ? [targetObligationId] : [],
      atDay,
      severity: { type: 'fixed', value: severity },
      payload: {},
      hop: 0,
    });
  };

  const handleBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog ref={dialogRef} className="panel-backdrop" onMouseDown={handleBackdrop} onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby="event-panel-title">
      <aside className="side-panel" onMouseDown={(event) => event.stopPropagation()}>
        <div className="side-panel__header"><div><p className="eyebrow">Discrete event</p><h2 id="event-panel-title">Tambah event</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Tutup panel"><X size={20} /></button></div>
        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="form-field"><span>Jenis event</span><select value={type} onChange={(event) => setType(event.target.value as ScenarioEvent['type'])}>{Object.entries(eventLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <div className="form-grid">
            <label className="form-field"><span>Hari ke-</span><input type="number" min={0} max={horizonDays} value={atDay} onChange={(event) => setAtDay(Number(event.target.value))} /></label>
            <label className="form-field"><span>Tanggal simulasi</span><input value={eventDate} readOnly /></label>
          </div>
          <label className="form-field"><span>Aktor sumber</span><select value={sourceStakeholderId} onChange={(event) => setSourceStakeholderId(event.target.value)}><option value="">Sistem/kebijakan</option>{stakeholders.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Aktor target</span><select value={targetStakeholderId} onChange={(event) => setTargetStakeholderId(event.target.value)}><option value="">Semua yang relevan</option>{stakeholders.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Kewajiban target</span><select value={targetObligationId} onChange={(event) => setTargetObligationId(event.target.value)}><option value="">Semua yang relevan</option>{obligations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Severity awal: {Math.round(severity * 100)}%</span><input type="range" min={0} max={1} step={0.05} value={severity} onChange={(event) => setSeverity(Number(event.target.value))} /></label>
          <div className="data-boundary-note"><strong>Event tidak menulis hasil secara langsung.</strong><p>State hanya berubah jika hard guard dan transition rule versi aktif mengizinkannya.</p></div>
          <div className="side-panel__footer"><Button variant="ghost" onClick={onClose}>Batal</Button><Button type="submit" variant="primary" icon={<CalendarPlus size={17} />}>Tambahkan event</Button></div>
        </form>
      </aside>
    </dialog>
  );
}
