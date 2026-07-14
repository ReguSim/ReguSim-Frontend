import { ApiError, type ApiErrorCode } from './ApiError';
import type { ReguSimApi } from './ReguSimApi';
import { API_TOKEN_HEADER } from './wire/contract-v1';
import { parseApiErrorEnvelope, unwrapApiEnvelope } from './wire/envelope';
import type {
  CandidatePatch,
  ChatMessage,
  CreateProjectInput,
  DiagnosticArtifact,
  DocumentImportItem,
  DocumentMetadataInput,
  EntityChat,
  EvidenceSnapshot,
  ExportArtifact,
  PassageRecord,
  ProcessingJob,
  ProjectBackupArtifact,
  ProjectSummary,
  Relationship,
  RiaReport,
  RuntimeStatus,
  Scenario,
  ScenarioValidation,
  SimulationBatch,
  SimulationResults,
  StakeholderCard,
  WorkspaceSnapshot,
} from '../domain/models';

interface HttpReguSimApiOptions {
  origin: string;
  token: string;
  timeoutMs?: number;
}

function statusToCode(status: number): ApiErrorCode {
  if (status === 401 || status === 403) return 'UNAUTHORIZED_LOCAL_CLIENT';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 400 || status === 422) return 'VALIDATION_FAILED';
  return 'UNKNOWN';
}

function idempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export class HttpReguSimApi implements ReguSimApi {
  private readonly origin: string;
  private readonly token: string;
  private readonly timeoutMs: number;

  constructor({ origin, token, timeoutMs = 30_000 }: HttpReguSimApiOptions) {
    this.origin = origin.replace(/\/$/, '');
    this.token = token;
    this.timeoutMs = timeoutMs;
  }

  getRuntime(signal?: AbortSignal): Promise<RuntimeStatus> {
    return this.request('/runtime', { signal });
  }

  listProjects(signal?: AbortSignal): Promise<ProjectSummary[]> {
    return this.request('/projects', { signal });
  }

  createProject(input: CreateProjectInput, signal?: AbortSignal): Promise<ProjectSummary> {
    return this.request('/projects', {
      method: 'POST',
      body: input,
      signal,
      idempotent: true,
    });
  }

  archiveProject(projectId: string, signal?: AbortSignal): Promise<ProjectSummary> {
    return this.request(`/projects/${projectId}/archive`, { method: 'POST', signal });
  }

  restoreProject(projectId: string, signal?: AbortSignal): Promise<ProjectSummary> {
    return this.request(`/projects/${projectId}/restore`, { method: 'POST', signal });
  }

  async deleteProject(projectId: string, confirmation: string, signal?: AbortSignal): Promise<void> {
    await this.request(`/projects/${projectId}`, {
      method: 'DELETE',
      body: { confirmation },
      signal,
    });
  }

  restoreProjectBackup(file: File, signal?: AbortSignal): Promise<ProjectSummary> {
    const formData = new FormData();
    formData.append('backup', file, file.name);
    return this.request('/projects/restore-backup', {
      method: 'POST',
      body: formData,
      signal,
      idempotent: true,
    });
  }

  getWorkspace(projectId: string, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
    return this.request(`/projects/${projectId}/workspace`, { signal });
  }

  getPassage(projectId: string, passageId: string, signal?: AbortSignal): Promise<PassageRecord> {
    return this.request(`/projects/${projectId}/passages/${passageId}`, { signal });
  }

  importDocuments(projectId: string, items: DocumentImportItem[], signal?: AbortSignal): Promise<ProcessingJob> {
    const formData = new FormData();
    items.forEach(({ file }) => formData.append('files', file, file.name));
    formData.append(
      'manifest',
      JSON.stringify(items.map(({ file, metadata }) => ({ fileName: file.name, metadata }))),
    );
    return this.request(`/projects/${projectId}/documents`, {
      method: 'POST',
      body: formData,
      signal,
      idempotent: true,
    });
  }

  getProcessingJob(jobId: string, signal?: AbortSignal): Promise<ProcessingJob> {
    return this.request(`/jobs/${jobId}`, { signal });
  }

  updateDocumentMetadata(
    projectId: string,
    documentId: string,
    metadata: DocumentMetadataInput,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot> {
    return this.request(`/projects/${projectId}/documents/${documentId}/metadata`, {
      method: 'PUT',
      body: metadata,
      signal,
    });
  }

  reviewCandidate(
    projectId: string,
    candidateId: string,
    patch: CandidatePatch,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot> {
    return this.request(`/projects/${projectId}/compiler-candidates/${candidateId}`, {
      method: 'PATCH',
      body: patch,
      signal,
    });
  }

  updateStakeholder(
    projectId: string,
    stakeholder: StakeholderCard,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot> {
    return this.request(`/projects/${projectId}/stakeholders/${stakeholder.id}`, {
      method: 'PUT',
      body: stakeholder,
      signal,
    });
  }

  updateRelationship(
    projectId: string,
    relationship: Relationship,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot> {
    return this.request(`/projects/${projectId}/relationships/${relationship.id}`, {
      method: 'PUT',
      body: relationship,
      signal,
    });
  }

  freezeEvidenceSnapshot(projectId: string, signal?: AbortSignal): Promise<EvidenceSnapshot> {
    return this.request(`/projects/${projectId}/evidence-snapshots/freeze`, {
      method: 'POST',
      signal,
      idempotent: true,
    });
  }

  createScenarioVersion(projectId: string, scenario: Scenario, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
    return this.request(`/projects/${projectId}/scenarios/${scenario.id}/versions`, {
      method: 'POST',
      body: scenario,
      signal,
      idempotent: true,
    });
  }

  validateScenario(projectId: string, scenarioId: string, signal?: AbortSignal): Promise<ScenarioValidation> {
    return this.request(`/projects/${projectId}/scenarios/${scenarioId}/validate`, {
      method: 'POST',
      signal,
    });
  }

  startSimulation(projectId: string, scenarioId: string, signal?: AbortSignal): Promise<SimulationBatch> {
    return this.request(`/projects/${projectId}/scenarios/${scenarioId}/simulations`, {
      method: 'POST',
      signal,
      idempotent: true,
    });
  }

  getSimulation(simulationId: string, signal?: AbortSignal): Promise<SimulationBatch> {
    return this.request(`/simulations/${simulationId}/progress`, { signal });
  }

  cancelSimulation(simulationId: string, signal?: AbortSignal): Promise<SimulationBatch> {
    return this.request(`/simulations/${simulationId}/cancel`, { method: 'POST', signal });
  }

  getResults(simulationId: string, signal?: AbortSignal): Promise<SimulationResults> {
    return this.request(`/simulations/${simulationId}/results`, { signal });
  }

  getReport(simulationId: string, signal?: AbortSignal): Promise<RiaReport> {
    return this.request(`/simulations/${simulationId}/reports/current`, { signal });
  }

  getEntityChat(simulationId: string, stakeholderId: string, signal?: AbortSignal): Promise<EntityChat> {
    return this.request(`/simulations/${simulationId}/entities/${stakeholderId}/chat`, { signal });
  }

  sendEntityMessage(
    simulationId: string,
    stakeholderId: string,
    content: string,
    signal?: AbortSignal,
  ): Promise<ChatMessage> {
    return this.request(`/simulations/${simulationId}/entities/${stakeholderId}/chat`, {
      method: 'POST',
      body: { content },
      signal,
      idempotent: true,
    });
  }

  exportReport(
    simulationId: string,
    format: 'markdown' | 'pdf',
    signal?: AbortSignal,
  ): Promise<ExportArtifact> {
    return this.request(`/simulations/${simulationId}/reports/export`, {
      method: 'POST',
      body: { format },
      signal,
      idempotent: true,
    });
  }

  backupProject(projectId: string, signal?: AbortSignal): Promise<ProjectBackupArtifact> {
    return this.request(`/projects/${projectId}/backup`, {
      method: 'POST',
      signal,
      idempotent: true,
    });
  }

  createDiagnosticBundle(
    projectId: string,
    includeDocumentContent: boolean,
    signal?: AbortSignal,
  ): Promise<DiagnosticArtifact> {
    return this.request(`/projects/${projectId}/diagnostics`, {
      method: 'POST',
      body: { includeDocumentContent },
      signal,
      idempotent: true,
    });
  }

  private async request<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      body?: unknown;
      signal?: AbortSignal;
      idempotent?: boolean;
    },
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort('timeout'), this.timeoutMs);
    const abortFromCaller = () => controller.abort(options.signal?.reason);
    options.signal?.addEventListener('abort', abortFromCaller, { once: true });

    const headers = new Headers({
      Accept: 'application/json',
      'X-ReguSim-Client': 'desktop',
    });
    if (this.token) headers.set(API_TOKEN_HEADER, this.token);
    if (options.idempotent) headers.set('Idempotency-Key', idempotencyKey());

    const requestBody =
      options.body instanceof FormData
        ? options.body
        : options.body === undefined
          ? undefined
          : JSON.stringify(options.body);
    if (options.body !== undefined && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    try {
      const response = await fetch(`${this.origin}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: requestBody,
        signal: controller.signal,
      });

      if (!response.ok) {
        const body = await this.readErrorBody(response);
        throw new ApiError(
          statusToCode(response.status),
          body.message ?? `Backend lokal menolak permintaan (${response.status}).`,
          { status: response.status, detail: body.detail },
        );
      }

      try {
        return unwrapApiEnvelope<T>(await response.json());
      } catch (error) {
        throw new ApiError('INVALID_RESPONSE', 'Backend lokal mengirim respons yang tidak dapat dibaca.', {
          cause: error,
        });
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted && !options.signal?.aborted) {
        throw new ApiError('REQUEST_TIMEOUT', 'Permintaan ke backend lokal melewati batas waktu.', { cause: error });
      }
      if (options.signal?.aborted) throw error;
      throw new ApiError(
        'NETWORK_UNAVAILABLE',
        'Backend lokal belum dapat dihubungi. Periksa status runtime lalu coba lagi.',
        { cause: error },
      );
    } finally {
      globalThis.clearTimeout(timeout);
      options.signal?.removeEventListener('abort', abortFromCaller);
    }
  }

  private async readErrorBody(response: Response): Promise<{ message?: string; detail?: string }> {
    try {
      const parsed = parseApiErrorEnvelope(await response.json());
      return parsed
        ? {
            message: parsed.error.message,
            detail: `${parsed.error.code} · request ${parsed.error.requestId}`,
          }
        : {};
    } catch {
      return {};
    }
  }
}
