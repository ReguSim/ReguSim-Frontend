import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { useReguSim } from '../app/useReguSim';
import { AppTopbar } from '../components/AppTopbar';
import { GlobalFeedback } from '../components/GlobalFeedback';
import { WorkspaceSidebar } from '../components/WorkspaceSidebar';

export function WorkspaceLayout() {
  const { projectId } = useParams();
  const { workspace, workspaceLoading, loadWorkspace } = useReguSim();

  useEffect(() => {
    if (projectId) void loadWorkspace(projectId);
  }, [loadWorkspace, projectId]);

  return (
    <div className="app-shell">
      <AppTopbar projectName={workspace?.project.name} />
      <GlobalFeedback />
      <div className="workspace-frame">
        <WorkspaceSidebar />
        <main className="workspace-main" tabIndex={-1}>
          {workspaceLoading ? (
            <div className="page-loading" role="status">
              <span className="loading-pulse" aria-hidden="true" />
              <div>
                <strong>Membuka proyek lokal</strong>
                <p>Memeriksa database, snapshot, dan job terakhir…</p>
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
