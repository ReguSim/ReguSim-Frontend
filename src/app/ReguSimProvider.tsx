import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { DemoReguSimApi } from '../api/DemoReguSimApi';
import type { ReguSimApi } from '../api/ReguSimApi';
import { createApi } from '../api/createApi';
import { humanizeApiError } from '../api/ApiError';
import type {
  CreateProjectInput,
  ProjectSummary,
  RuntimeStatus,
  WorkspaceSnapshot,
} from '../domain/models';
import { ReguSimContext, type ReguSimContextValue } from './ReguSimContext';

interface ReguSimProviderProps extends PropsWithChildren {
  api?: ReguSimApi;
}

function isDirectDemoRoute(): boolean {
  return typeof window !== 'undefined' && /#\/(?:showcase|demo)/.test(window.location.hash);
}

export function ReguSimProvider({ api: providedApi, children }: ReguSimProviderProps) {
  const [api, setApi] = useState<ReguSimApi | null>(providedApi ?? null);
  const [runtime, setRuntime] = useState<RuntimeStatus | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isDemo, setIsDemo] = useState(providedApi instanceof DemoReguSimApi);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const bootstrapGenerationRef = useRef(0);

  const bootstrap = useCallback(async (candidate?: ReguSimApi) => {
    const generation = ++bootstrapGenerationRef.current;
    setInitializing(true);
    setError(null);
    try {
      const selectedApi = candidate ?? (await createApi());
      const [nextRuntime, nextProjects] = await Promise.all([
        selectedApi.getRuntime(),
        selectedApi.listProjects(),
      ]);
      if (!mountedRef.current || generation !== bootstrapGenerationRef.current) return;
      setApi(selectedApi);
      setRuntime(nextRuntime);
      setProjects(nextProjects);
      setIsDemo(selectedApi instanceof DemoReguSimApi);
    } catch (caught) {
      if (mountedRef.current && generation === bootstrapGenerationRef.current) {
        setError(humanizeApiError(caught));
      }
    } finally {
      if (mountedRef.current && generation === bootstrapGenerationRef.current) {
        setInitializing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void bootstrap(providedApi ?? (isDirectDemoRoute() ? new DemoReguSimApi() : undefined));
    return () => {
      mountedRef.current = false;
      bootstrapGenerationRef.current += 1;
    };
  }, [bootstrap, providedApi]);

  const requireApi = useCallback((): ReguSimApi => {
    if (!api) throw new Error('Backend lokal belum siap.');
    return api;
  }, [api]);

  const refreshProjects = useCallback(async () => {
    try {
      setProjects(await requireApi().listProjects());
    } catch (caught) {
      setError(humanizeApiError(caught));
    }
  }, [requireApi]);

  const createProject = useCallback(
    async (input: CreateProjectInput): Promise<ProjectSummary> => {
      setBusy(true);
      setError(null);
      try {
        const created = await requireApi().createProject(input);
        setProjects((current) => [created, ...current]);
        setNotice('Proyek siap dengan baseline graph versioned dan evidence index yang sudah terikat.');
        return created;
      } catch (caught) {
        setError(humanizeApiError(caught));
        throw caught;
      } finally {
        setBusy(false);
      }
    },
    [requireApi],
  );

  const updateProjectStatus = useCallback(
    async (projectId: string, nextStatus: 'active' | 'archived') => {
      setBusy(true);
      setError(null);
      try {
        const updated =
          nextStatus === 'archived'
            ? await requireApi().archiveProject(projectId)
            : await requireApi().restoreProject(projectId);
        setProjects((current) =>
          current.map((project) => (project.id === projectId ? updated : project)),
        );
        setNotice(nextStatus === 'archived' ? 'Proyek diarsipkan.' : 'Proyek diaktifkan kembali.');
      } catch (caught) {
        setError(humanizeApiError(caught));
      } finally {
        setBusy(false);
      }
    },
    [requireApi],
  );

  const loadWorkspace = useCallback(
    async (projectId: string) => {
      if (workspace?.project.id === projectId) return;
      setWorkspaceLoading(true);
      setError(null);
      try {
        setWorkspace(await requireApi().getWorkspace(projectId));
      } catch (caught) {
        setError(humanizeApiError(caught));
        setWorkspace(null);
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [requireApi, workspace?.project.id],
  );

  const value = useMemo<ReguSimContextValue>(
    () => ({
      api,
      runtime,
      projects,
      workspace,
      initializing,
      workspaceLoading,
      busy,
      isDemo,
      error,
      notice,
      retryInitialization: () => bootstrap(providedApi),
      activateDemo: () => bootstrap(new DemoReguSimApi()),
      refreshProjects,
      createProject,
      archiveProject: (projectId) => updateProjectStatus(projectId, 'archived'),
      restoreProject: (projectId) => updateProjectStatus(projectId, 'active'),
      loadWorkspace,
      clearWorkspace: () => setWorkspace(null),
      replaceWorkspace: setWorkspace,
      dismissError: () => setError(null),
      dismissNotice: () => setNotice(null),
      showNotice: setNotice,
    }),
    [
      api,
      bootstrap,
      busy,
      createProject,
      error,
      initializing,
      isDemo,
      loadWorkspace,
      notice,
      projects,
      providedApi,
      refreshProjects,
      runtime,
      updateProjectStatus,
      workspace,
      workspaceLoading,
    ],
  );

  return <ReguSimContext.Provider value={value}>{children}</ReguSimContext.Provider>;
}
