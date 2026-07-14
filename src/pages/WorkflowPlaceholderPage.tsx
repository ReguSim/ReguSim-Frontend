import { ArrowRight, Construction } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useReguSim } from '../app/useReguSim';

interface WorkflowPlaceholderPageProps {
  eyebrow: string;
  title: string;
  description: string;
  nextPath?: string;
  nextLabel?: string;
}

export function WorkflowPlaceholderPage({
  eyebrow,
  title,
  description,
  nextPath,
  nextLabel,
}: WorkflowPlaceholderPageProps) {
  const { projectId } = useParams();
  const { workspace } = useReguSim();

  if (!workspace) {
    return (
      <div className="empty-state empty-state--page">
        <Construction size={26} />
        <h2>Proyek belum dapat dibuka</h2>
        <p>Periksa status runtime atau kembali ke daftar proyek.</p>
        <Link className="button button--secondary button--medium" to="/">Kembali ke proyek</Link>
      </div>
    );
  }

  return (
    <div className="workflow-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </header>
      <section className="placeholder-card">
        <Construction size={24} />
        <h2>Ruang kerja siap dihubungkan</h2>
        <p>Komponen khusus tahap ini sedang disusun di atas kontrak API yang sudah terversi.</p>
        {nextPath && nextLabel && (
          <Link
            className="button button--secondary button--medium"
            to={`/projects/${projectId}/${nextPath}`}
          >
            <ArrowRight size={16} aria-hidden="true" />
            <span>{nextLabel}</span>
          </Link>
        )}
      </section>
    </div>
  );
}
