import { createContext } from 'react';
import type { ReguSimApi } from '../api/ReguSimApi';
import type {
  CreateProjectInput,
  ProjectSummary,
  RuntimeStatus,
  WorkspaceSnapshot,
} from '../domain/models';

export interface ReguSimContextValue {
  api: ReguSimApi | null;
  runtime: RuntimeStatus | null;
  projects: ProjectSummary[];
  workspace: WorkspaceSnapshot | null;
  initializing: boolean;
  workspaceLoading: boolean;
  busy: boolean;
  isDemo: boolean;
  error: string | null;
  notice: string | null;
  retryInitialization: () => Promise<void>;
  activateDemo: () => Promise<void>;
  refreshProjects: () => Promise<void>;
  createProject: (input: CreateProjectInput) => Promise<ProjectSummary>;
  archiveProject: (projectId: string) => Promise<void>;
  restoreProject: (projectId: string) => Promise<void>;
  loadWorkspace: (projectId: string) => Promise<void>;
  clearWorkspace: () => void;
  replaceWorkspace: (workspace: WorkspaceSnapshot) => void;
  dismissError: () => void;
  dismissNotice: () => void;
  showNotice: (message: string) => void;
}

export const ReguSimContext = createContext<ReguSimContextValue | null>(null);
