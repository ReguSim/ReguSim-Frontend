import {
  BookOpenCheck,
  BotMessageSquare,
  Boxes,
  FileCheck2,
  FileStack,
  Gauge,
  History,
  Network,
  PlayCircle,
  ScrollText,
  Scale,
  Share2,
  Zap,
} from 'lucide-react';
import { NavLink, useParams } from 'react-router-dom';
import { useReguSim } from '../app/useReguSim';

const primaryNavItems = [
  { path: 'quick', label: 'Quick Simulation', icon: Zap },
  { path: 'report', label: 'Ringkasan dampak', icon: Gauge, requiresResult: true },
] as const;

const analystNavItems = [
  { path: 'graph', label: 'Graph & sumber', icon: Share2 },
  { path: 'documents', label: 'Dokumen', icon: FileStack },
  { path: 'compiler', label: 'Review compiler', icon: FileCheck2 },
  { path: 'stakeholders', label: 'Stakeholder', icon: Network },
  { path: 'scenario', label: 'Skenario', icon: Boxes },
  { path: 'simulation', label: 'Simulasi', icon: PlayCircle },
  { path: 'results', label: 'Hasil & trace', icon: Gauge, requiresResult: true },
  { path: 'impact', label: 'Impact & response', icon: Scale, requiresResult: true },
  { path: 'analyst-report', label: 'Draft RIA', icon: ScrollText, requiresResult: true },
  { path: 'chat', label: 'Entity chat', icon: BotMessageSquare, requiresResult: true },
  { path: 'audit', label: 'Riwayat audit', icon: History },
] as const;

export function WorkspaceSidebar() {
  const { projectId } = useParams();
  const { workspace } = useReguSim();
  const hasResult = Boolean(workspace?.results || workspace?.simulation?.status === 'completed');
  const reviewTotal = workspace?.candidates.length ?? 0;
  const reviewed = workspace?.candidates.filter(({ reviewStatus }) => reviewStatus !== 'pending').length ?? 0;
  const baselineReady = workspace?.baselineBinding?.status === 'ready';

  return (
    <aside className="workspace-sidebar" aria-label="Tahapan analisis">
      <div className="workspace-sidebar__summary">
        <span className="summary-ring" aria-hidden="true">
          <BookOpenCheck size={20} />
        </span>
        <div>
          <small>Kesiapan model</small>
          <strong>{baselineReady ? 'Baseline graph terikat' : reviewTotal === 0 ? 'Memuat baseline' : `${reviewed}/${reviewTotal} clause`}</strong>
        </div>
      </div>
      <nav className="workspace-nav">
        <p>Simulasi</p>
        {primaryNavItems.map((item) => {
          const { path, label, icon: Icon } = item;
          const requiresResult = 'requiresResult' in item && item.requiresResult;
          const disabled = requiresResult && !hasResult;
          if (disabled) {
            return (
              <span
                key={path}
                className="workspace-nav__item workspace-nav__item--disabled"
                aria-disabled="true"
                title="Selesaikan simulasi untuk membuka bagian ini."
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{label}</span>
              </span>
            );
          }
          return (
            <NavLink
              key={path}
              to={`/projects/${projectId}/${path}`}
              className={({ isActive }) =>
                `workspace-nav__item${isActive ? ' workspace-nav__item--active' : ''}`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          );
        })}
        <p className="workspace-nav__section">Detail analis</p>
        {analystNavItems.map((item) => {
          const { path, label, icon: Icon } = item;
          const requiresResult = 'requiresResult' in item && item.requiresResult;
          const disabled = requiresResult && !hasResult;
          if (disabled) {
            return (
              <span
                key={path}
                className="workspace-nav__item workspace-nav__item--disabled"
                aria-disabled="true"
                title="Selesaikan simulasi untuk membuka bagian ini."
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{label}</span>
              </span>
            );
          }
          return (
            <NavLink
              key={path}
              to={`/projects/${projectId}/${path}`}
              className={({ isActive }) =>
                `workspace-nav__item${isActive ? ' workspace-nav__item--active' : ''}${disabled ? ' workspace-nav__item--disabled' : ''}`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          );
        })}
      </nav>
      <div className="workspace-sidebar__boundary">
        <strong>Batas penggunaan</strong>
        <p>Scenario exploration, bukan prediksi atau keputusan hukum.</p>
      </div>
    </aside>
  );
}
