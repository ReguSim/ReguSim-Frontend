import { useMemo, useState } from 'react';
import { Archive, FolderPlus, Search, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppTopbar } from '../components/AppTopbar';
import { Button } from '../components/Button';
import { GlobalFeedback } from '../components/GlobalFeedback';
import { NewProjectPanel } from '../components/NewProjectPanel';
import { ProjectCard } from '../components/ProjectCard';
import { useReguSim } from '../app/useReguSim';

export function ProjectHubPage() {
  const navigate = useNavigate();
  const {
    projects,
    busy,
    isDemo,
    createProject,
    archiveProject,
    restoreProject,
  } = useReguSim();
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);

  const visibleProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('id-ID');
    return projects.filter((project) => {
      const statusMatches = showArchived ? project.status === 'archived' : project.status === 'active';
      const queryMatches =
        normalizedQuery.length === 0 ||
        project.name.toLocaleLowerCase('id-ID').includes(normalizedQuery) ||
        project.policyQuestion.toLocaleLowerCase('id-ID').includes(normalizedQuery);
      return statusMatches && queryMatches;
    });
  }, [projects, query, showArchived]);

  const activeCount = projects.filter(({ status }) => status === 'active').length;
  const totalDocuments = projects.reduce((total, project) => total + project.documentCount, 0);
  const totalSimulations = projects.reduce((total, project) => total + project.simulationCount, 0);

  return (
    <div className="app-shell app-shell--hub">
      <AppTopbar />
      <GlobalFeedback />
      <main className="hub-main">
        {isDemo && (
          <section className="demo-banner" aria-label="Mode demonstrasi">
            <ShieldCheck size={19} />
            <div>
              <strong>Anda sedang melihat data sintetis demonstrasi.</strong>
              <span>Data ini membantu mengevaluasi alur antarmuka dan bukan bukti hasil pilot.</span>
            </div>
          </section>
        )}
        <section className="hub-hero">
          <div>
            <p className="eyebrow">Ruang kerja analisis kebijakan</p>
            <h1>Selamat datang kembali.</h1>
            <p>
              Susun evidence, periksa model regulasi, dan jalankan scenario exploration yang dapat ditelusuri.
            </p>
          </div>
          <Button variant="primary" icon={<FolderPlus size={18} />} onClick={() => setShowNewProject(true)}>
            Proyek baru
          </Button>
        </section>
        <section className="hub-stats" aria-label="Ringkasan ruang kerja">
          <article>
            <small>Proyek aktif</small>
            <strong>{activeCount}</strong>
            <span>pada perangkat ini</span>
          </article>
          <article>
            <small>Dokumen sumber</small>
            <strong>{totalDocuments}</strong>
            <span>PDF, TXT, dan MD</span>
          </article>
          <article>
            <small>Simulation batch</small>
            <strong>{totalSimulations}</strong>
            <span>dengan seed tercatat</span>
          </article>
          <article className="hub-stats__boundary">
            <small>Mode pemrosesan</small>
            <strong>Lokal</strong>
            <span>telemetry nonaktif</span>
          </article>
        </section>
        <section className="projects-section">
          <div className="section-heading section-heading--toolbar">
            <div>
              <p className="eyebrow">Portofolio lokal</p>
              <h2>{showArchived ? 'Proyek diarsipkan' : 'Proyek aktif'}</h2>
            </div>
            <div className="project-toolbar">
              <label className="search-field">
                <Search size={17} aria-hidden="true" />
                <span className="sr-only">Cari proyek</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari nama atau pertanyaan kebijakan"
                />
              </label>
              <Button
                variant={showArchived ? 'secondary' : 'ghost'}
                size="small"
                icon={<Archive size={16} />}
                onClick={() => setShowArchived((current) => !current)}
              >
                {showArchived ? 'Lihat aktif' : 'Arsip'}
              </Button>
            </div>
          </div>
          {visibleProjects.length > 0 ? (
            <div className="project-grid">
              {visibleProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  busy={busy}
                  onArchive={(projectId) => void archiveProject(projectId)}
                  onRestore={(projectId) => void restoreProject(projectId)}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <FolderPlus size={26} />
              <h3>{query ? 'Tidak ada proyek yang cocok' : 'Belum ada proyek di bagian ini'}</h3>
              <p>{query ? 'Ubah kata pencarian atau periksa arsip.' : 'Buat proyek untuk memulai intake dokumen.'}</p>
              {!query && !showArchived && (
                <Button variant="primary" onClick={() => setShowNewProject(true)}>Buat proyek pertama</Button>
              )}
            </div>
          )}
        </section>
      </main>
      {showNewProject && (
        <NewProjectPanel
          busy={busy}
          onClose={() => setShowNewProject(false)}
          onCreate={async (input) => {
            const project = await createProject(input);
            setShowNewProject(false);
            void navigate(`/projects/${project.id}/graph`);
            return project;
          }}
        />
      )}
    </div>
  );
}
