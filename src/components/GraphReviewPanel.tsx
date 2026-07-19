import { AlertTriangle, Check, FileDiff, FileSearch, X } from 'lucide-react';
import { useState } from 'react';
import type { FocusRegulation, GraphChangeSet, PolicyDelta } from '../domain/models';
import { Button } from './Button';
import { StatusBadge } from './StatusBadge';

interface GraphReviewPanelProps {
  changeSets: GraphChangeSet[];
  focusRegulations: FocusRegulation[];
  policyDeltas: PolicyDelta[];
  busy: boolean;
  onReviewChangeSet: (
    id: string,
    status: 'approved' | 'rejected',
    note?: string,
  ) => Promise<void>;
  onReviewPolicyDelta: (
    id: string,
    status: 'approved' | 'rejected',
    note?: string,
  ) => Promise<void>;
}

function reviewTone(status: GraphChangeSet['reviewStatus']) {
  if (status === 'approved') return 'success' as const;
  if (status === 'rejected') return 'danger' as const;
  return 'warning' as const;
}

export function GraphReviewPanel({
  changeSets,
  focusRegulations,
  policyDeltas,
  busy,
  onReviewChangeSet,
  onReviewPolicyDelta,
}: GraphReviewPanelProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <section className="graph-review-grid" aria-label="Review perubahan graph dan policy delta">
      <article className="content-card graph-review-card">
        <div className="content-card__header">
          <div>
            <h2>Context change sets</h2>
            <p>Context/evidence hanya menjadi overlay setelah reviewer menyetujuinya.</p>
          </div>
          <StatusBadge tone={changeSets.some(({ reviewStatus }) => reviewStatus === 'pending') ? 'warning' : 'success'}>
            {changeSets.filter(({ reviewStatus }) => reviewStatus === 'pending').length} pending
          </StatusBadge>
        </div>
        <div className="graph-review-list">
          {changeSets.length === 0 && (
            <div className="mini-empty"><FileSearch size={18} /> Belum ada usulan dari context tambahan.</div>
          )}
          {changeSets.map((changeSet) => (
            <article className="graph-review-item" key={changeSet.id}>
              <div className="graph-review-item__heading">
                <div>
                  <strong>{changeSet.title}</strong>
                  <p>{changeSet.summary}</p>
                </div>
                <StatusBadge tone={reviewTone(changeSet.reviewStatus)}>{changeSet.reviewStatus}</StatusBadge>
              </div>
              <ul className="graph-change-list">
                {changeSet.operations.map((operation) => (
                  <li key={operation.id}>
                    <StatusBadge tone={operation.changeStatus === 'conflict' ? 'danger' : operation.changeStatus === 'unverified' ? 'warning' : 'info'}>
                      {operation.changeStatus}
                    </StatusBadge>
                    <span><strong>{operation.label}</strong><small>{operation.summary}</small></span>
                  </li>
                ))}
              </ul>
              {changeSet.reviewStatus === 'pending' && (
                <div className="graph-review-item__actions">
                  <label className="form-field">
                    <span>Catatan reviewer (opsional)</span>
                    <input
                      value={notes[changeSet.id] ?? ''}
                      onChange={(event) => setNotes((current) => ({ ...current, [changeSet.id]: event.target.value }))}
                      placeholder="Alasan menerima atau menolak"
                    />
                  </label>
                  <div>
                    <Button
                      size="small"
                      variant="danger"
                      icon={<X size={15} />}
                      disabled={busy}
                      onClick={() => void onReviewChangeSet(changeSet.id, 'rejected', notes[changeSet.id])}
                    >
                      Tolak
                    </Button>
                    <Button
                      size="small"
                      variant="primary"
                      icon={<Check size={15} />}
                      disabled={busy}
                      onClick={() => void onReviewChangeSet(changeSet.id, 'approved', notes[changeSet.id])}
                    >
                      Setujui overlay
                    </Button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      </article>

      <article className="content-card graph-review-card">
        <div className="content-card__header">
          <div>
            <h2>Focus regulation & policy delta</h2>
            <p>Regulasi baru dibandingkan langsung dengan baseline terikat.</p>
          </div>
          <StatusBadge tone={policyDeltas.some(({ reviewStatus }) => reviewStatus === 'pending') ? 'warning' : 'success'}>
            {policyDeltas.filter(({ reviewStatus }) => reviewStatus === 'pending').length} pending
          </StatusBadge>
        </div>
        <div className="focus-regulation-strip">
          {focusRegulations.length === 0 ? (
            <span><AlertTriangle size={16} /> Belum ada regulasi fokus.</span>
          ) : focusRegulations.map((focus) => (
            <span key={focus.id}>
              <FileDiff size={16} />
              <strong>{focus.title}</strong>
              <small>{focus.version ? `v${focus.version} · ` : ''}{focus.status}</small>
            </span>
          ))}
        </div>
        <div className="graph-review-list">
          {policyDeltas.map((delta) => (
            <article className="graph-review-item" key={delta.id}>
              {(() => {
                const conflictCount = delta.changes.filter(({ changeStatus }) => changeStatus === 'conflict').length;
                const unverifiedCount = delta.changes.filter(({ changeStatus }) => changeStatus === 'unverified').length;
                return <>
              <div className="graph-review-item__heading">
                <div>
                  <strong>{delta.title}</strong>
                  <p>{delta.summary}</p>
                </div>
                  <StatusBadge tone={reviewTone(delta.reviewStatus)}>{delta.reviewStatus}</StatusBadge>
              </div>
              {conflictCount > 0 && (
                <div className="inline-alert inline-alert--danger">
                  <AlertTriangle size={16} /> {conflictCount} conflict identitas atau aturan ambigu harus diselesaikan sebelum delta dapat disetujui.
                </div>
              )}
              {unverifiedCount > 0 && (
                <div className="inline-alert inline-alert--warning">
                  <AlertTriangle size={16} /> {unverifiedCount} operasi dengan evidence belum cukup akan dikecualikan dari snapshot saat kandidat terverifikasi disetujui.
                </div>
              )}
              <ul className="graph-change-list">
                {delta.changes.map((operation) => (
                  <li key={operation.id}>
                    <StatusBadge tone={operation.changeStatus === 'conflict' ? 'danger' : operation.changeStatus === 'unverified' ? 'warning' : 'info'}>
                      {operation.changeStatus}
                    </StatusBadge>
                    <span><strong>{operation.label}</strong><small>{operation.summary}</small></span>
                  </li>
                ))}
              </ul>
              {delta.reviewStatus === 'pending' && (
                <div className="graph-review-item__actions">
                  <label className="form-field">
                    <span>Catatan reviewer (opsional)</span>
                    <input
                      value={notes[delta.id] ?? ''}
                      onChange={(event) => setNotes((current) => ({ ...current, [delta.id]: event.target.value }))}
                      placeholder="Catatan keputusan policy delta"
                    />
                  </label>
                  <div>
                    <Button
                      size="small"
                      variant="danger"
                      icon={<X size={15} />}
                      disabled={busy}
                      onClick={() => void onReviewPolicyDelta(delta.id, 'rejected', notes[delta.id])}
                    >
                      Tolak
                    </Button>
                    <Button
                      size="small"
                      variant="primary"
                      icon={<Check size={15} />}
                      disabled={busy || conflictCount > 0}
                      onClick={() => void onReviewPolicyDelta(delta.id, 'approved', notes[delta.id])}
                    >
                      {unverifiedCount > 0 ? 'Setujui kandidat terverifikasi' : 'Setujui delta'}
                    </Button>
                  </div>
                </div>
              )}
                </>;
              })()}
            </article>
          ))}
          {policyDeltas.length === 0 && (
            <div className="mini-empty"><FileDiff size={18} /> Policy delta akan muncul setelah regulasi fokus diproses.</div>
          )}
        </div>
      </article>
    </section>
  );
}
