import { CircleHelp, Database, HardDrive } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useReguSim } from '../app/useReguSim';
import { Brand } from './Brand';
import { StatusBadge } from './StatusBadge';

interface AppTopbarProps {
  projectName?: string;
}

export function AppTopbar({ projectName }: AppTopbarProps) {
  const { runtime, isDemo } = useReguSim();
  const runtimeReady = runtime?.api === 'ready' && runtime.database === 'ready';

  return (
    <header className="topbar">
      <Link to="/" className="topbar__brand-link" aria-label="Kembali ke daftar proyek">
        <Brand />
      </Link>
      <div className="topbar__context" aria-label="Lokasi saat ini">
        <span>Ruang kerja</span>
        {projectName && <strong>{projectName}</strong>}
      </div>
      <div className="topbar__actions">
        {isDemo && <StatusBadge tone="warning">Data demonstrasi</StatusBadge>}
        <StatusBadge tone={runtimeReady ? 'success' : 'warning'}>
          <Database size={13} />
          {runtimeReady ? 'Runtime siap' : 'Runtime terbatas'}
        </StatusBadge>
        <StatusBadge tone="info">
          <HardDrive size={13} />
          Lokal · tanpa telemetry
        </StatusBadge>
        <button className="icon-button" type="button" aria-label="Buka bantuan">
          <CircleHelp size={19} />
        </button>
      </div>
    </header>
  );
}
