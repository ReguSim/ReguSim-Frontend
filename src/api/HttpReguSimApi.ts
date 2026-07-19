import { ApiError, type ApiErrorCode } from './ApiError';
import type { ReguSimApi } from './ReguSimApi';
import { API_TOKEN_HEADER } from './wire/contract-v1';
import type {
  WireBackupDto,
  WireChatDto,
  WireDiagnosticBundleDto,
  WireDocumentImportBatchDto,
  WireDocumentDto,
  WireEvidenceSnapshotDto,
  WireExportArtifactDto,
  WireFocusRegulationDto,
  WireGraphChangeSetDto,
  WireJobDto,
  WirePassageDto,
  WirePolicyDeltaDto,
  WireProjectGraphDto,
  WireQuickSimulationPreparationDto,
  WireProjectSummaryDto,
  WireReportDto,
  WireRuntimeDto,
  WireScenarioDto,
  WireScenarioValidationDto,
  WireSimulationBatchDto,
  WireSimulationResultsDto,
  WireSimulationRunTraceDto,
  WireWorkspaceDto,
} from './wire/contract-v1';
import { parseApiErrorEnvelope, unwrapApiEnvelope } from './wire/envelope';
import {
  mapBackupDto,
  mapChatDto,
  mapChatMessageDto,
  mapDiagnosticDto,
  mapEvidenceSnapshotDto,
  mapExportArtifactDto,
  mapFocusRegulationDto,
  mapGraphChangeSetDto,
  mapJobDto,
  mapPassageDto,
  mapPolicyDeltaDto,
  mapProjectGraphDto,
  mapQuickSimulationPreparationDto,
  mapProjectSummaryDto,
  mapReportDto,
  mapRuntimeDto,
  mapScenarioValidationDto,
  mapSimulationBatchDto,
  mapSimulationResultsDto,
  mapWorkspaceDto,
  toAssignmentUpdateDto,
  toAssumptionCreateDto,
  toCandidateReviewDto,
  toCreateProjectDto,
  toDocumentMetadataDto,
  toRelationshipUpsertDto,
  toScenarioUpsertDto,
  toStakeholderUpsertDto,
} from './wire/mappers';
import type {
  CandidatePatch,
  ChatMessage,
  CreateProjectInput,
  AssignmentRecord,
  AssumptionEntry,
  DiagnosticArtifact,
  DocumentImportBatch,
  DocumentImportItem,
  DocumentMetadataInput,
  EntityChat,
  EvidenceSnapshot,
  ExportArtifact,
  FocusRegulation,
  GraphChangeSet,
  PassageRecord,
  ProcessingJob,
  ProjectBackupArtifact,
  ProjectSummary,
  ProjectGraph,
  QuickSimulationPreparation,
  QuickSimulationOptions,
  PolicyDelta,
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
  saveFile?: (blob: Blob, filename: string) => void | Promise<void>;
}

interface DownloadableArtifact {
  contentType: string;
  downloadPath: string;
  fileName: string;
  sha256: string;
  sizeBytes: number;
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

function saveBlobToDevice(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    // A zero-delay revoke races the download handoff in Chromium/WebView on
    // some local desktop builds. Keep the URL long enough for the browser to
    // claim the blob, then release it without retaining the report in memory.
    globalThis.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  }
}

function hexDigest(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function deriveLegacyProjectGraph(workspace: WorkspaceSnapshot): ProjectGraph {
  const evidenceByPassage = new Map(
    workspace.candidates
      .flatMap(({ evidence }) => evidence)
      .map((anchor) => [anchor.passageId, anchor] as const),
  );
  const evidenceFor = (ids: string[]) =>
    ids.flatMap((id) => {
      const anchor = evidenceByPassage.get(id);
      if (!anchor) return [];
      return [{
        documentId: anchor.documentId,
        passageId: anchor.passageId,
        documentTitle: anchor.documentTitle ?? 'Dokumen proyek',
        locator: [anchor.section, anchor.page ? `hal. ${anchor.page}` : undefined]
          .filter(Boolean)
          .join(' · ') || 'Lokasi tidak tersedia',
        quote: anchor.quote,
      }];
    });
  const originFor = (provenance: string) =>
    provenance === 'template' ? 'baseline' as const : provenance === 'evidence' ? 'project_context' as const : 'project_overlay' as const;
  const nodes = [
    ...workspace.stakeholders.map((stakeholder) => ({
      id: stakeholder.id,
      label: stakeholder.name,
      type: `stakeholder:${stakeholder.type}`,
      origin: originFor(stakeholder.provenance.kind),
      reviewStatus: 'approved' as const,
      changeStatus: 'unchanged' as const,
      confidence: stakeholder.provenance.confidence ?? stakeholder.evidenceCoverage,
      jurisdiction: stakeholder.jurisdiction,
      version: String(stakeholder.version),
      rationale: stakeholder.provenance.note,
      evidence: evidenceFor(stakeholder.provenance.evidenceIds),
    })),
    ...workspace.obligations.map((obligation) => ({
      id: obligation.id,
      label: obligation.name,
      type: 'obligation',
      origin: originFor(obligation.provenance),
      reviewStatus: 'approved' as const,
      changeStatus: 'unchanged' as const,
      confidence: obligation.evidenceIds.length > 0 ? 0.8 : 0.5,
      version: String(obligation.version),
      rationale: obligation.action,
      evidence: evidenceFor(obligation.evidenceIds),
    })),
  ];
  const edges = [
    ...workspace.relationships.map((relationship) => ({
      id: relationship.id,
      sourceId: relationship.sourceId,
      targetId: relationship.targetId,
      label: relationship.type.replaceAll('_', ' '),
      type: `relationship:${relationship.type}`,
      origin: originFor(relationship.provenance),
      reviewStatus: 'approved' as const,
      changeStatus: 'unchanged' as const,
      confidence: relationship.confidence,
      version: String(relationship.version),
      rationale: relationship.rationale,
      evidence: evidenceFor(relationship.evidenceIds),
    })),
    ...workspace.assignments.map((assignment) => ({
      id: assignment.id,
      sourceId: assignment.stakeholderId,
      targetId: assignment.obligationId,
      label: 'memiliki kewajiban',
      type: 'assignment',
      origin: originFor(assignment.provenance),
      reviewStatus: 'approved' as const,
      changeStatus: 'unchanged' as const,
      confidence: assignment.evidenceIds.length > 0 ? 0.8 : 0.5,
      rationale: undefined,
      evidence: evidenceFor(assignment.evidenceIds),
    })),
  ];
  const countByOrigin = (origin: ProjectGraph['nodes'][number]['origin']) => ({
    nodes: nodes.filter((node) => node.origin === origin).length,
    edges: edges.filter((edge) => edge.origin === origin).length,
  });
  const baseline = countByOrigin('baseline');
  const context = countByOrigin('project_context');
  const overlay = countByOrigin('project_overlay');
  const focusDocuments = workspace.documents.filter(({ role }) => role === 'focus_regulation');
  return {
    projectId: workspace.project.id,
    baselineBinding: workspace.baselineBinding,
    generatedAt: new Date().toISOString(),
    nodes,
    edges,
    composition: {
      baseline: {
        label: workspace.baselineBinding?.packName ?? 'Graph proyek versi lama',
        version: workspace.baselineBinding?.version,
        status: workspace.baselineBinding?.status === 'ready' ? 'ready' : 'missing',
        documentCount: 0,
        nodeCount: baseline.nodes,
        edgeCount: baseline.edges,
        approvedItemIds: [],
      },
      projectContext: {
        label: 'Project context',
        status: 'ready',
        documentCount: workspace.documents.filter(({ role }) => role === 'context').length,
        nodeCount: context.nodes,
        edgeCount: context.edges,
        approvedItemIds: [],
      },
      focusRegulation: {
        label: 'Focus regulation',
        status: focusDocuments.length > 0 ? 'pending_review' : 'missing',
        documentCount: focusDocuments.length,
        nodeCount: 0,
        edgeCount: 0,
        approvedItemIds: [],
      },
      projectOverlay: {
        label: 'Project overlay',
        status: 'ready',
        documentCount: 0,
        nodeCount: overlay.nodes,
        edgeCount: overlay.edges,
        approvedItemIds: [],
      },
      snapshotReady: Boolean(workspace.baselineBinding?.status === 'ready'),
    },
  };
}

export class HttpReguSimApi implements ReguSimApi {
  private readonly origin: string;
  private readonly token: string;
  private readonly timeoutMs: number;
  private readonly saveFile: (blob: Blob, filename: string) => void | Promise<void>;
  private readonly workspaceCache = new Map<string, WorkspaceSnapshot>();
  private readonly simulationProjectIds = new Map<string, string>();

  constructor({ origin, token, timeoutMs = 30_000, saveFile = saveBlobToDevice }: HttpReguSimApiOptions) {
    this.origin = origin.replace(/\/$/, '');
    this.token = token;
    this.timeoutMs = timeoutMs;
    this.saveFile = saveFile;
  }

  async getRuntime(signal?: AbortSignal): Promise<RuntimeStatus> {
    return mapRuntimeDto(await this.request<WireRuntimeDto>('/runtime', { signal }));
  }

  async listProjects(signal?: AbortSignal): Promise<ProjectSummary[]> {
    return (await this.request<WireProjectSummaryDto[]>('/projects', { signal })).map(mapProjectSummaryDto);
  }

  async createProject(input: CreateProjectInput, signal?: AbortSignal): Promise<ProjectSummary> {
    const project = await this.request<WireProjectSummaryDto>('/projects', {
      method: 'POST',
      body: toCreateProjectDto(input),
      signal,
      idempotent: true,
    });
    return mapProjectSummaryDto(project);
  }

  async archiveProject(projectId: string, signal?: AbortSignal): Promise<ProjectSummary> {
    return mapProjectSummaryDto(await this.request<WireProjectSummaryDto>(`/projects/${projectId}/status`, { method: 'POST', body: { status: 'archived' }, signal }));
  }

  async restoreProject(projectId: string, signal?: AbortSignal): Promise<ProjectSummary> {
    return mapProjectSummaryDto(await this.request<WireProjectSummaryDto>(`/projects/${projectId}/status`, { method: 'POST', body: { status: 'active' }, signal }));
  }

  async deleteProject(projectId: string, confirmation: string, signal?: AbortSignal): Promise<void> {
    await this.request(`/projects/${projectId}`, {
      method: 'DELETE',
      body: { confirmProjectId: projectId },
      signal,
    });
    void confirmation;
    this.workspaceCache.delete(projectId);
  }

  async restoreProjectBackup(projectId: string, backupId: string, signal?: AbortSignal): Promise<ProjectSummary> {
    const project = await this.request<WireProjectSummaryDto>(`/projects/${projectId}/restore`, {
      method: 'POST',
      body: { backupId },
      signal,
      idempotent: true,
    });
    this.workspaceCache.delete(projectId);
    return mapProjectSummaryDto(project);
  }

  async getWorkspace(projectId: string, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
    const dto = await this.request<WireWorkspaceDto>(`/projects/${projectId}/workspace`, { signal });
    const workspace = mapWorkspaceDto(dto);
    this.workspaceCache.set(projectId, workspace);
    if (!dto.latestSimulationBatchId) return workspace;

    const batchDto = await this.request<WireSimulationBatchDto>(`/simulations/${dto.latestSimulationBatchId}/progress`, { signal });
    this.simulationProjectIds.set(batchDto.id, projectId);
    workspace.simulation = mapSimulationBatchDto(batchDto);
    if (batchDto.status === 'completed') {
      const [completedBatch, trace] = await Promise.all([
        this.request<WireSimulationResultsDto>(`/simulations/${batchDto.id}/results`, { signal }),
        this.request<WireSimulationRunTraceDto>(`/simulations/${batchDto.id}/traces?runIndex=0`, { signal }),
      ]);
      workspace.results = mapSimulationResultsDto(completedBatch, trace, workspace);
      workspace.simulation = { ...mapSimulationBatchDto(completedBatch), runHash: trace.manifestHash };
    }
    this.workspaceCache.set(projectId, workspace);
    return workspace;
  }

  async prepareQuickSimulation(
    projectId: string,
    options?: QuickSimulationOptions,
    signal?: AbortSignal,
  ): Promise<QuickSimulationPreparation> {
    return mapQuickSimulationPreparationDto(
      await this.request<WireQuickSimulationPreparationDto>(
        `/projects/${projectId}/quick-simulation/prepare`,
        { method: 'POST', body: options, signal, idempotent: true },
      ),
    );
  }

  async runQuickSimulation(projectId: string, preparationId: string, signal?: AbortSignal): Promise<SimulationBatch> {
    const batch = await this.request<WireSimulationBatchDto>(
      `/projects/${projectId}/quick-simulation/run`,
      { method: 'POST', body: { preparationId }, signal, idempotent: true },
    );
    this.simulationProjectIds.set(batch.id, projectId);
    return mapSimulationBatchDto(batch);
  }

  async getProjectGraph(projectId: string, signal?: AbortSignal): Promise<ProjectGraph> {
    try {
      return mapProjectGraphDto(
        await this.request<WireProjectGraphDto>(`/projects/${projectId}/graph`, { signal }),
      );
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'NOT_FOUND') throw error;
      return deriveLegacyProjectGraph(await this.ensureWorkspace(projectId, signal));
    }
  }

  async listGraphChangeSets(projectId: string, signal?: AbortSignal): Promise<GraphChangeSet[]> {
    try {
      return (
        await this.request<WireGraphChangeSetDto[]>(
          `/projects/${projectId}/graph-change-sets`,
          { signal },
        )
      ).map(mapGraphChangeSetDto);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'NOT_FOUND') return [];
      throw error;
    }
  }

  async reviewGraphChangeSet(
    projectId: string,
    changeSetId: string,
    reviewStatus: 'approved' | 'rejected',
    reviewerNote?: string,
    signal?: AbortSignal,
  ): Promise<GraphChangeSet> {
    return mapGraphChangeSetDto(
      await this.request<WireGraphChangeSetDto>(
        `/projects/${projectId}/graph-change-sets/${changeSetId}/review`,
        {
          method: 'PATCH',
          body: { reviewStatus, reviewerNote: reviewerNote?.trim() || null },
          signal,
        },
      ),
    );
  }

  async listFocusRegulations(projectId: string, signal?: AbortSignal): Promise<FocusRegulation[]> {
    try {
      return (
        await this.request<WireFocusRegulationDto[]>(
          `/projects/${projectId}/focus-regulations`,
          { signal },
        )
      ).map(mapFocusRegulationDto);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'NOT_FOUND') {
        const workspace = await this.ensureWorkspace(projectId, signal);
        return workspace.documents
          .filter(({ role }) => role === 'focus_regulation')
          .map((document) => ({
            id: `legacy-focus-${document.id}`,
            projectId,
            documentId: document.id,
            title: document.title,
            version: document.version,
            effectiveDate: document.effectiveDate,
            status: document.parserStatus === 'ready' ? 'ready' : document.parserStatus === 'failed' ? 'failed' : 'processing',
          }));
      }
      throw error;
    }
  }

  async listPolicyDeltas(projectId: string, signal?: AbortSignal): Promise<PolicyDelta[]> {
    try {
      return (
        await this.request<WirePolicyDeltaDto[]>(`/projects/${projectId}/policy-deltas`, {
          signal,
        })
      ).map(mapPolicyDeltaDto);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'NOT_FOUND') return [];
      throw error;
    }
  }

  async reviewPolicyDelta(
    projectId: string,
    policyDeltaId: string,
    reviewStatus: 'approved' | 'rejected',
    reviewerNote?: string,
    signal?: AbortSignal,
  ): Promise<PolicyDelta> {
    return mapPolicyDeltaDto(
      await this.request<WirePolicyDeltaDto>(
        `/projects/${projectId}/policy-deltas/${policyDeltaId}/review`,
        {
          method: 'PATCH',
          body: { reviewStatus, reviewerNote: reviewerNote?.trim() || null },
          signal,
        },
      ),
    );
  }

  async getPassage(projectId: string, passageId: string, signal?: AbortSignal): Promise<PassageRecord> {
    return mapPassageDto(await this.request<WirePassageDto>(`/projects/${projectId}/passages/${passageId}`, { signal }));
  }

  async importDocuments(projectId: string, items: DocumentImportItem[], signal?: AbortSignal): Promise<DocumentImportBatch> {
    const formData = new FormData();
    items.forEach(({ file }) => formData.append('files', file, file.name));
    formData.append(
      'manifest',
      JSON.stringify({
        documents: items.map(({ file, metadata, role }) => ({
          filename: file.name,
          role,
          metadata: toDocumentMetadataDto(metadata),
        })),
      }),
    );
    const batch = await this.request<WireDocumentImportBatchDto>(`/projects/${projectId}/documents`, {
      method: 'POST',
      body: formData,
      signal,
      idempotent: true,
    });
    return {
      jobs: batch.jobs.map(mapJobDto),
      manifestErrors: batch.manifest?.errors.map(({ filename, ...error }) => ({ fileName: filename, ...error })) ?? [],
    };
  }

  async getProcessingJob(jobId: string, signal?: AbortSignal): Promise<ProcessingJob> {
    return mapJobDto(await this.request<WireJobDto>(`/jobs/${jobId}`, { signal }));
  }

  async startCompiler(projectId: string, signal?: AbortSignal): Promise<ProcessingJob> {
    return mapJobDto(await this.request<WireJobDto>(`/projects/${projectId}/compiler-jobs`, {
      method: 'POST',
      body: {},
      signal,
      idempotent: true,
    }));
  }

  async queueRetrievalIndex(projectId: string, signal?: AbortSignal): Promise<ProcessingJob> {
    return mapJobDto(await this.request<WireJobDto>(`/projects/${projectId}/retrieval/jobs`, {
      method: 'POST',
      body: {},
      signal,
      idempotent: true,
    }));
  }

  async updateDocumentMetadata(
    projectId: string,
    documentId: string,
    metadata: DocumentMetadataInput,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot> {
    await this.request<WireDocumentDto>(`/projects/${projectId}/documents/${documentId}`, {
      method: 'PATCH',
      body: toDocumentMetadataDto(metadata),
      signal,
    });
    return this.getWorkspace(projectId, signal);
  }

  async reviewCandidate(
    projectId: string,
    candidateId: string,
    patch: CandidatePatch,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot> {
    const workspace = await this.ensureWorkspace(projectId, signal);
    const candidate = workspace.candidates.find(({ id }) => id === candidateId);
    if (!candidate) throw new ApiError('NOT_FOUND', 'Kandidat compiler tidak ditemukan pada workspace aktif.');
    await this.request(`/projects/${projectId}/compiler-candidates/${candidateId}`, {
      method: 'PATCH',
      body: toCandidateReviewDto(patch, candidate),
      signal,
    });
    return this.getWorkspace(projectId, signal);
  }

  async updateStakeholder(
    projectId: string,
    stakeholder: StakeholderCard,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot> {
    await this.request(`/projects/${projectId}/stakeholders/${stakeholder.id}`, {
      method: 'PUT',
      body: toStakeholderUpsertDto(stakeholder),
      signal,
    });
    return this.getWorkspace(projectId, signal);
  }

  async createStakeholder(projectId: string, stakeholder: StakeholderCard, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
    await this.request(`/projects/${projectId}/stakeholders`, { method: 'POST', body: toStakeholderUpsertDto(stakeholder), signal, idempotent: true });
    return this.getWorkspace(projectId, signal);
  }

  async updateRelationship(
    projectId: string,
    relationship: Relationship,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot> {
    await this.request(`/projects/${projectId}/relationships/${relationship.id}`, {
      method: 'PUT',
      body: toRelationshipUpsertDto(relationship),
      signal,
    });
    return this.getWorkspace(projectId, signal);
  }

  async createRelationship(projectId: string, relationship: Relationship, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
    await this.request(`/projects/${projectId}/relationships`, { method: 'POST', body: toRelationshipUpsertDto(relationship), signal, idempotent: true });
    return this.getWorkspace(projectId, signal);
  }

  async createAssumption(projectId: string, assumption: AssumptionEntry, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
    await this.request(`/projects/${projectId}/assumptions`, { method: 'POST', body: toAssumptionCreateDto(assumption), signal, idempotent: true });
    return this.getWorkspace(projectId, signal);
  }

  async updateAssignment(projectId: string, assignment: AssignmentRecord, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
    await this.request(`/projects/${projectId}/assignments/${assignment.id}`, { method: 'PUT', body: toAssignmentUpdateDto(assignment), signal });
    return this.getWorkspace(projectId, signal);
  }

  async freezeEvidenceSnapshot(projectId: string, signal?: AbortSignal): Promise<EvidenceSnapshot> {
    return mapEvidenceSnapshotDto(await this.request<WireEvidenceSnapshotDto>(`/projects/${projectId}/evidence-snapshots`, {
      method: 'POST',
      signal,
      idempotent: true,
    }));
  }

  async createScenarioVersion(projectId: string, scenario: Scenario, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
    await this.request<WireScenarioDto>(`/projects/${projectId}/scenarios/${scenario.id}`, {
      method: 'PUT',
      body: toScenarioUpsertDto(scenario),
      signal,
      idempotent: true,
    });
    return this.getWorkspace(projectId, signal);
  }

  async validateScenario(projectId: string, scenarioId: string, signal?: AbortSignal): Promise<ScenarioValidation> {
    void projectId;
    return mapScenarioValidationDto(await this.request<WireScenarioValidationDto>(`/scenarios/${scenarioId}/validate`, {
      method: 'POST',
      signal,
    }));
  }

  async startSimulation(projectId: string, scenarioId: string, signal?: AbortSignal): Promise<SimulationBatch> {
    const workspace = await this.ensureWorkspace(projectId, signal);
    const scenario = workspace.scenario;
    const batch = await this.request<WireSimulationBatchDto>(`/scenarios/${scenarioId}/simulations`, {
      method: 'POST',
      body: scenario ? { runCount: scenario.runCount, seed: scenario.baseSeed } : {},
      signal,
      idempotent: true,
    });
    this.simulationProjectIds.set(batch.id, projectId);
    return mapSimulationBatchDto(batch);
  }

  async getSimulation(simulationId: string, signal?: AbortSignal): Promise<SimulationBatch> {
    return mapSimulationBatchDto(await this.request<WireSimulationBatchDto>(`/simulations/${simulationId}/progress`, { signal }));
  }

  async cancelSimulation(simulationId: string, signal?: AbortSignal): Promise<SimulationBatch> {
    return mapSimulationBatchDto(await this.request<WireSimulationBatchDto>(`/simulations/${simulationId}/cancel`, { method: 'POST', signal }));
  }

  async getResults(simulationId: string, signal?: AbortSignal): Promise<SimulationResults> {
    const [batch, trace] = await Promise.all([
      this.request<WireSimulationResultsDto>(`/simulations/${simulationId}/results`, { signal }),
      this.request<WireSimulationRunTraceDto>(`/simulations/${simulationId}/traces?runIndex=0`, { signal }),
    ]);
    const projectId = this.simulationProjectIds.get(simulationId) ?? batch.projectId;
    const workspace = await this.ensureWorkspace(projectId, signal, false);
    const results = mapSimulationResultsDto(batch, trace, workspace);
    this.simulationProjectIds.set(simulationId, projectId);
    return results;
  }

  async getLatestReport(simulationId: string, signal?: AbortSignal): Promise<RiaReport> {
    return mapReportDto(
      await this.request<WireReportDto>(`/simulations/${simulationId}/reports`, { signal }),
    );
  }

  async createReport(simulationId: string, signal?: AbortSignal): Promise<RiaReport> {
    return mapReportDto(await this.request<WireReportDto>(`/simulations/${simulationId}/reports`, {
      method: 'POST',
      body: {},
      signal,
      idempotent: true,
    }));
  }

  async getEntityChat(simulationId: string, stakeholderId: string, signal?: AbortSignal): Promise<EntityChat> {
    const response = await this.request<WireChatDto>(`/simulations/${simulationId}/entities/${stakeholderId}/chat`, { signal });
    return mapChatDto(response);
  }

  async sendEntityMessage(
    simulationId: string,
    stakeholderId: string,
    content: string,
    signal?: AbortSignal,
  ): Promise<ChatMessage> {
    const response = await this.request<WireChatDto>(`/simulations/${simulationId}/entities/${stakeholderId}/chat`, {
      method: 'POST',
      body: { message: content },
      signal,
      idempotent: true,
    });
    const assistant = [...response.messages].reverse().find(({ role }) => role === 'assistant');
    if (!assistant) throw new ApiError('INVALID_RESPONSE', 'Backend tidak mengembalikan jawaban entity chat.');
    return mapChatMessageDto(assistant);
  }

  async exportReport(
    projectId: string,
    simulationId: string,
    format: 'markdown' | 'pdf',
    signal?: AbortSignal,
  ): Promise<ExportArtifact> {
    const artifacts = await this.request<WireExportArtifactDto[]>(`/projects/${projectId}/export`, {
      method: 'POST',
      body: { simulationBatchId: simulationId, formats: [format] },
      signal,
      idempotent: true,
    });
    const artifact = artifacts.find(({ kind }) => kind === format);
    if (!artifact) throw new ApiError('INVALID_RESPONSE', `Backend tidak mengembalikan artefak ${format}.`);
    const mapped = mapExportArtifactDto(artifact);
    await this.downloadBinary(mapped, signal);
    return { ...mapped, downloaded: true };
  }

  async backupProject(projectId: string, signal?: AbortSignal): Promise<ProjectBackupArtifact> {
    const mapped = mapBackupDto(await this.request<WireBackupDto>(`/projects/${projectId}/backup`, {
      method: 'POST',
      body: { includeSourceDocuments: true },
      signal,
      idempotent: true,
    }));
    await this.downloadBinary(mapped, signal);
    return { ...mapped, downloaded: true };
  }

  async importProjectBackup(file: File, expectedSha256?: string, signal?: AbortSignal): Promise<ProjectSummary> {
    const form = new FormData();
    form.append('backup', file, file.name);
    const checksum = expectedSha256?.trim().toLowerCase();
    return mapProjectSummaryDto(await this.request<WireProjectSummaryDto>('/backups/import', {
      method: 'POST',
      body: form,
      signal,
      idempotent: true,
      headers: checksum ? { 'X-Content-Sha256': checksum } : undefined,
    }));
  }

  async createDiagnosticBundle(
    projectId: string,
    includeDocumentContent: boolean,
    signal?: AbortSignal,
  ): Promise<DiagnosticArtifact> {
    const mapped = mapDiagnosticDto(await this.request<WireDiagnosticBundleDto>('/diagnostics', {
      method: 'POST',
      body: { projectId, includeRawContent: includeDocumentContent, consent: includeDocumentContent },
      signal,
      idempotent: true,
    }));
    await this.downloadBinary(mapped, signal);
    return { ...mapped, downloaded: true };
  }

  private async ensureWorkspace(
    projectId: string,
    signal?: AbortSignal,
    hydrateSimulation = true,
  ): Promise<WorkspaceSnapshot> {
    const cached = this.workspaceCache.get(projectId);
    if (cached) return cached;
    if (hydrateSimulation) return this.getWorkspace(projectId, signal);
    const dto = await this.request<WireWorkspaceDto>(`/projects/${projectId}/workspace`, { signal });
    const workspace = mapWorkspaceDto(dto);
    this.workspaceCache.set(projectId, workspace);
    return workspace;
  }

  private async request<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      body?: unknown;
      signal?: AbortSignal;
      idempotent?: boolean;
      headers?: HeadersInit;
    },
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort('timeout'), this.timeoutMs);
    const abortFromCaller = () => controller.abort(options.signal?.reason);
    options.signal?.addEventListener('abort', abortFromCaller, { once: true });

    const headers = new Headers(options.headers);
    headers.set('Accept', 'application/json');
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

  private async downloadBinary(artifact: DownloadableArtifact, signal?: AbortSignal): Promise<void> {
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort('timeout'), this.timeoutMs);
    const abortFromCaller = () => controller.abort(signal?.reason);
    signal?.addEventListener('abort', abortFromCaller, { once: true });

    const headers = new Headers({ Accept: artifact.contentType });
    if (this.token) headers.set(API_TOKEN_HEADER, this.token);

    try {
      const response = await fetch(`${this.origin}${artifact.downloadPath}`, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      if (!response.ok) {
        const body = await this.readErrorBody(response);
        throw new ApiError(
          statusToCode(response.status),
          body.message ?? `Backend lokal menolak unduhan (${response.status}).`,
          { status: response.status, detail: body.detail },
        );
      }

      const announcedSha256 = response.headers.get('x-content-sha256')?.trim().toLowerCase();
      const expectedSha256 = artifact.sha256.trim().toLowerCase();
      if (announcedSha256 && announcedSha256 !== expectedSha256) {
        throw new ApiError('INVALID_RESPONSE', 'Checksum header unduhan tidak cocok dengan receipt artefak.');
      }

      let bytes: ArrayBuffer;
      try {
        bytes = await response.arrayBuffer();
      } catch (error) {
        throw new ApiError('INVALID_RESPONSE', 'Isi file unduhan tidak dapat dibaca.', { cause: error });
      }
      if (bytes.byteLength !== artifact.sizeBytes) {
        throw new ApiError('INVALID_RESPONSE', 'Ukuran file unduhan tidak cocok dengan receipt artefak.');
      }
      if (!globalThis.crypto?.subtle) {
        throw new ApiError('INVALID_RESPONSE', 'Runtime tidak menyediakan verifikasi SHA-256 untuk unduhan.');
      }

      let actualSha256: string;
      try {
        actualSha256 = hexDigest(await globalThis.crypto.subtle.digest('SHA-256', bytes));
      } catch (error) {
        throw new ApiError('INVALID_RESPONSE', 'Checksum file unduhan tidak dapat diverifikasi.', { cause: error });
      }
      if (actualSha256 !== expectedSha256) {
        throw new ApiError('INVALID_RESPONSE', 'Isi file unduhan gagal verifikasi SHA-256.');
      }

      try {
        await this.saveFile(new Blob([bytes], { type: artifact.contentType }), artifact.fileName);
      } catch (error) {
        throw new ApiError('UNKNOWN', 'File telah dibuat, tetapi WebView tidak dapat menyimpan unduhan.', { cause: error });
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted && !signal?.aborted) {
        throw new ApiError('REQUEST_TIMEOUT', 'Unduhan dari backend lokal melewati batas waktu.', { cause: error });
      }
      if (signal?.aborted) throw error;
      throw new ApiError('NETWORK_UNAVAILABLE', 'Artefak lokal belum dapat diunduh. Coba lagi setelah memeriksa runtime.', {
        cause: error,
      });
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener('abort', abortFromCaller);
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
