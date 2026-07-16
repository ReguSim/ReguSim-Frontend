import { Archive, ArrowUpRight, FileText, GitBranch, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProjectSummary } from '../domain/models';
import { classificationLabels, formatDateTime } from '../domain/labels';
import { Button } from './Button';
import { StatusBadge } from './StatusBadge';

interface ProjectCardProps {
  project: ProjectSummary;
  busy: boolean;
  onArchive: (projectId: string) => void;
  onRestore: (projectId: string) => void;
}

export function ProjectCard({ project, busy, onArchive, onRestore }: ProjectCardProps) {
  return (
    <article className="project-card">
      <div className="project-card__topline">
        <span className="project-card__badges">
          <StatusBadge tone={project.classification === 'public' ? 'success' : 'warning'}>
            {classificationLabels[project.classification]}
          </StatusBadge>
          <StatusBadge tone={project.baselineBinding?.status === 'ready' ? 'success' : 'warning'}>
            {project.baselineBinding?.status === 'ready' ? 'Baseline terikat' : 'Baseline belum siap'}
          </StatusBadge>
        </span>
        <span>Diperbarui {formatDateTime(project.updatedAt)}</span>
      </div>
      <div className="project-card__body">
        <h3>{project.name}</h3>
        <p>{project.policyQuestion}</p>
      </div>
      <dl className="project-card__metrics">
        <div>
          <dt><FileText size={14} /> Dokumen</dt>
          <dd>{project.documentCount}</dd>
        </div>
        <div>
          <dt><GitBranch size={14} /> Clause diterima</dt>
          <dd>{project.acceptedClauseCount}</dd>
        </div>
        <div>
          <dt><PlayCircle size={14} /> Simulasi</dt>
          <dd>{project.simulationCount}</dd>
        </div>
      </dl>
      <div className="project-card__actions">
        {project.status === 'active' ? (
          <Button
            size="small"
            variant="ghost"
            icon={<Archive size={15} />}
            disabled={busy}
            onClick={() => onArchive(project.id)}
          >
            Arsipkan
          </Button>
        ) : (
          <Button size="small" variant="ghost" disabled={busy} onClick={() => onRestore(project.id)}>
            Aktifkan kembali
          </Button>
        )}
        <Link className="button button--primary button--small" to={`/projects/${project.id}/graph`}>
          <span>Buka proyek</span>
          <ArrowUpRight size={15} />
        </Link>
      </div>
    </article>
  );
}
