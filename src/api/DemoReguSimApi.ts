import { ApiError } from './ApiError';
import type { ReguSimApi } from './ReguSimApi';
import {
  createDemoAssistantMessage,
  DEMO_PROJECT_ID,
  demoReport,
  demoFocusRegulations,
  demoGraphChangeSets,
  demoPolicyDeltas,
  demoProjectGraph,
  demoResults,
  demoRuntime,
  demoSimulation,
  demoValidation,
  demoWorkspace,
  initialDemoChats,
  initialDemoChat,
} from './demoFixtures';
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

const wait = (milliseconds = 90) => new Promise<void>((resolve) => globalThis.setTimeout(resolve, milliseconds));
const clone = <T>(value: T): T => structuredClone(value);

function newId(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}

function emptyWorkspace(project: ProjectSummary): WorkspaceSnapshot {
  const workspace = clone(demoWorkspace);
  const baseScenario = requireScenario(workspace);
  workspace.project = project;
  workspace.documents = [];
  workspace.candidates = [];
  workspace.stakeholders = [];
  workspace.relationships = [];
  workspace.obligations = [];
  workspace.assignments = [];
  workspace.assumptions = [];
  workspace.evidenceSnapshot = {
    id: newId('snapshot'),
    version: 'draft-v1',
    status: 'draft',
    documentHashes: [],
    acceptedCandidateIds: [],
    stakeholderModelVersion: 'model-v1',
    createdAt: new Date().toISOString(),
  };
  workspace.scenario = {
    ...baseScenario,
    id: newId('scenario'),
    projectId: project.id,
    name: 'Skenario utama',
    version: 1,
    policyObjective: project.policyQuestion,
    evidenceSnapshotVersion: null,
    selectedDocumentIds: [],
    selectedStakeholderIds: [],
    selectedObligationIds: [],
    events: [],
    updatedAt: new Date().toISOString(),
  };
  workspace.validation = null;
  workspace.simulation = null;
  workspace.results = null;
  workspace.report = null;
  workspace.auditEntries = [];
  workspace.baselineBinding = project.baselineBinding;
  return workspace;
}

export class DemoReguSimApi implements ReguSimApi {
  private readonly workspaces = new Map<string, WorkspaceSnapshot>([
    [DEMO_PROJECT_ID, clone(demoWorkspace)],
  ]);
  private readonly jobs = new Map<string, ProcessingJob>();
  private readonly jobDocumentIds = new Map<string, string>();
  private readonly jobProjectIds = new Map<string, string>();
  private readonly chats = new Map<string, EntityChat>(
    initialDemoChats.map((chat) => [`${chat.simulationId}:${chat.stakeholderId}`, clone(chat)]),
  );
  private readonly graphs = new Map<string, ProjectGraph>([
    [DEMO_PROJECT_ID, clone(demoProjectGraph)],
  ]);
  private readonly graphChangeSets = new Map<string, GraphChangeSet[]>([
    [DEMO_PROJECT_ID, clone(demoGraphChangeSets)],
  ]);
  private readonly focusRegulations = new Map<string, FocusRegulation[]>([
    [DEMO_PROJECT_ID, clone(demoFocusRegulations)],
  ]);
  private readonly policyDeltas = new Map<string, PolicyDelta[]>([
    [DEMO_PROJECT_ID, clone(demoPolicyDeltas)],
  ]);

  async getRuntime(): Promise<RuntimeStatus> {
    await wait();
    return clone(demoRuntime);
  }

  async listProjects(): Promise<ProjectSummary[]> {
    await wait();
    return [...this.workspaces.values()]
      .map(({ project }) => clone(project))
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  }

  async createProject(input: CreateProjectInput): Promise<ProjectSummary> {
    await wait();
    const project: ProjectSummary = {
      id: newId('project'),
      ...input,
      status: 'active',
      updatedAt: new Date().toISOString(),
      documentCount: 0,
      acceptedClauseCount: 0,
      simulationCount: 0,
      baselineBinding: {
        ...clone(demoProjectGraph.baselineBinding!),
        boundAt: new Date().toISOString(),
      },
    };
    this.workspaces.set(project.id, emptyWorkspace(project));
    this.graphs.set(project.id, {
      ...clone(demoProjectGraph),
      projectId: project.id,
      generatedAt: new Date().toISOString(),
      nodes: demoProjectGraph.nodes.filter(({ origin }) => origin === 'baseline').map(clone),
      edges: demoProjectGraph.edges.filter(({ origin }) => origin === 'baseline').map(clone),
      composition: {
        ...clone(demoProjectGraph.composition),
        projectContext: { ...clone(demoProjectGraph.composition.projectContext), status: 'ready', documentCount: 0, nodeCount: 0, edgeCount: 0, approvedItemIds: [] },
        focusRegulation: { ...clone(demoProjectGraph.composition.focusRegulation), status: 'missing', documentCount: 0, nodeCount: 0, edgeCount: 0, approvedItemIds: [] },
        projectOverlay: { ...clone(demoProjectGraph.composition.projectOverlay), status: 'ready', documentCount: 0, nodeCount: 0, edgeCount: 0, approvedItemIds: [] },
        snapshotReady: false,
        snapshotHash: undefined,
      },
    });
    this.graphChangeSets.set(project.id, []);
    this.focusRegulations.set(project.id, []);
    this.policyDeltas.set(project.id, []);
    return clone(project);
  }

  async archiveProject(projectId: string): Promise<ProjectSummary> {
    await wait();
    return this.setProjectStatus(projectId, 'archived');
  }

  async restoreProject(projectId: string): Promise<ProjectSummary> {
    await wait();
    return this.setProjectStatus(projectId, 'active');
  }

  async deleteProject(projectId: string, confirmation: string): Promise<void> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    if (confirmation !== workspace.project.name) {
      throw new ApiError('VALIDATION_FAILED', 'Nama proyek tidak cocok. Penghapusan dibatalkan.');
    }
    this.workspaces.delete(projectId);
  }

  async restoreProjectBackup(projectId: string, backupId: string): Promise<ProjectSummary> {
    await wait();
    if (!backupId.trim()) {
      throw new ApiError('VALIDATION_FAILED', 'Backup ID wajib diisi.');
    }
    const workspace = this.requireWorkspace(projectId);
    workspace.project.updatedAt = new Date().toISOString();
    return clone(workspace.project);
  }

  async getWorkspace(projectId: string): Promise<WorkspaceSnapshot> {
    await wait();
    return clone(this.requireWorkspace(projectId));
  }

  async prepareQuickSimulation(projectId: string, options?: QuickSimulationOptions): Promise<QuickSimulationPreparation> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const focus = workspace.documents.filter(({ role, parserStatus }) => role === 'focus_regulation' && parserStatus === 'ready').at(-1);
    const now = new Date().toISOString();
    if (!focus) {
      return {
        id: `quick-${projectId}`,
        projectId,
        status: 'awaiting_documents',
        focusDocumentId: null,
        focusDocumentTitle: null,
        policyQuestion: workspace.project.policyQuestion,
        options: options ?? { runCount: 200, horizonDays: 90, profile: 'balanced' },
        scope: [], obligations: [], coordinationSignals: [], assumptions: [],
        evidenceCoverage: { acceptedCandidateCount: 0, confidence: 0, summary: 'Unggah regulasi fokus untuk memulai.' },
        warnings: [],
        blockers: [{ code: 'FOCUS_REGULATION_REQUIRED', message: 'Unggah satu PDF regulasi fokus untuk memulai simulasi.' }],
        scenarioId: null, evidenceSnapshotVersion: null, policyDeltaIds: [],
        inputHash: `scenario:${projectId}:empty`, createdAt: now, updatedAt: now,
      };
    }
    const scenario = requireScenario(workspace);
    const quickOptions = options ?? { runCount: 200, horizonDays: 90, profile: 'balanced' } as const;
    const scope = workspace.stakeholders.slice(0, 5).map((stakeholder, index) => ({
      stakeholderId: stakeholder.id,
      name: stakeholder.name,
      type: stakeholder.type,
      reasons: [index === 0 ? 'direct_subject' : index === 1 ? 'reporting_recipient' : 'baseline_relation'] as QuickSimulationPreparation['scope'][number]['reasons'],
      confidence: stakeholder.evidenceCoverage,
    }));
    const obligations = workspace.obligations.slice(0, 5).map((obligation) => ({ id: obligation.id, label: obligation.name, deadline: obligation.deadline ?? null }));
    const snapshot = requireEvidenceSnapshot(workspace);
    snapshot.status = 'frozen';
    snapshot.frozenAt = now;
    scenario.evidenceSnapshotVersion = snapshot.version;
    scenario.selectedDocumentIds = workspace.documents.map(({ id }) => id);
    scenario.selectedStakeholderIds = scope.map(({ stakeholderId }) => stakeholderId);
    scenario.selectedObligationIds = obligations.map(({ id }) => id);
    scenario.runCount = quickOptions.runCount;
    scenario.horizonDays = quickOptions.horizonDays;
    workspace.validation = { valid: true, checkedAt: now, issues: [] };
    return {
      id: `quick-${projectId}`,
      projectId,
      status: 'ready',
      focusDocumentId: focus.id,
      focusDocumentTitle: focus.title,
      policyQuestion: workspace.project.policyQuestion,
      options: quickOptions,
      scope,
      obligations,
      coordinationSignals: ['reports to: Penyelenggara → OJK', 'supervises: OJK → Penyelenggara'],
      assumptions: ['Tanggal berlaku dan deadline mengikuti metadata skenario yang tersedia.'],
      evidenceCoverage: { acceptedCandidateCount: workspace.candidates.filter(({ reviewStatus }) => reviewStatus !== 'rejected').length, confidence: 0.78, summary: 'Coverage evidence untuk alur Quick Simulation.' },
      warnings: [], blockers: [], scenarioId: scenario.id, evidenceSnapshotVersion: snapshot.version,
      policyDeltaIds: this.policyDeltas.get(projectId)?.filter(({ reviewStatus }) => reviewStatus === 'approved').map(({ id }) => id) ?? [],
      inputHash: `scenario:${projectId}:${focus.id}`, createdAt: now, updatedAt: now,
    };
  }

  async runQuickSimulation(projectId: string, preparationId: string): Promise<SimulationBatch> {
    await this.prepareQuickSimulation(projectId);
    void preparationId;
    return this.startSimulation(projectId);
  }

  async getProjectGraph(projectId: string): Promise<ProjectGraph> {
    await wait();
    const graph = this.graphs.get(projectId);
    if (!graph) throw new ApiError('NOT_FOUND', 'Graph proyek tidak ditemukan.');
    return clone(graph);
  }

  async listGraphChangeSets(projectId: string): Promise<GraphChangeSet[]> {
    await wait();
    this.requireWorkspace(projectId);
    return clone(this.graphChangeSets.get(projectId) ?? []);
  }

  async reviewGraphChangeSet(
    projectId: string,
    changeSetId: string,
    reviewStatus: 'approved' | 'rejected',
    reviewerNote?: string,
  ): Promise<GraphChangeSet> {
    await wait();
    const items = this.graphChangeSets.get(projectId) ?? [];
    const item = items.find(({ id }) => id === changeSetId);
    if (!item) throw new ApiError('NOT_FOUND', 'Change set tidak ditemukan.');
    item.reviewStatus = reviewStatus;
    item.reviewerNote = reviewerNote;
    const graph = this.graphs.get(projectId);
    if (graph) {
      graph.composition.projectContext.approvedItemIds = items
        .filter(({ reviewStatus: status }) => status === 'approved')
        .map(({ id }) => id);
    }
    return clone(item);
  }

  async listFocusRegulations(projectId: string): Promise<FocusRegulation[]> {
    await wait();
    this.requireWorkspace(projectId);
    return clone(this.focusRegulations.get(projectId) ?? []);
  }

  async listPolicyDeltas(projectId: string): Promise<PolicyDelta[]> {
    await wait();
    this.requireWorkspace(projectId);
    return clone(this.policyDeltas.get(projectId) ?? []);
  }

  async reviewPolicyDelta(
    projectId: string,
    policyDeltaId: string,
    reviewStatus: 'approved' | 'rejected',
    reviewerNote?: string,
  ): Promise<PolicyDelta> {
    await wait();
    const items = this.policyDeltas.get(projectId) ?? [];
    const item = items.find(({ id }) => id === policyDeltaId);
    if (!item) throw new ApiError('NOT_FOUND', 'Policy delta tidak ditemukan.');
    item.reviewStatus = reviewStatus;
    item.reviewerNote = reviewerNote;
    const graph = this.graphs.get(projectId);
    if (graph) {
      graph.composition.focusRegulation.approvedItemIds = items
        .filter(({ reviewStatus: status }) => status === 'approved')
        .map(({ id }) => id);
      graph.composition.snapshotReady = items.some(({ reviewStatus: status }) => status === 'approved');
    }
    return clone(item);
  }

  async getPassage(projectId: string, passageId: string): Promise<PassageRecord> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const anchor = workspace.candidates
      .flatMap((candidate) => candidate.evidence)
      .find((item) => item.passageId === passageId);
    if (!anchor) throw new ApiError('NOT_FOUND', 'Passage sumber tidak ditemukan dalam snapshot proyek.');
    return {
      ...clone(anchor),
      hierarchy: [anchor.section ?? 'Bagian tanpa judul'],
      text: anchor.quote,
      ocrGenerated: false,
    };
  }

  async importDocuments(projectId: string, items: DocumentImportItem[]): Promise<DocumentImportBatch> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const importedAt = new Date().toISOString();
    const records = items.map(({ file, metadata, role }) => ({
      id: newId('doc'),
      fileName: file.name,
      ...metadata,
      importedAt,
      sha256: 'scenario-hash-pending-backend',
      passageCount: 0,
      parserStatus: 'queued' as const,
      parserVersion: 'structure-parser@scenario',
      warnings: [],
      ocrGenerated: false,
      role,
      roleDeclared: true,
    }));
    workspace.documents.push(...records);
    workspace.project.documentCount = workspace.documents.length;
    workspace.project.updatedAt = importedAt;
    requireEvidenceSnapshot(workspace).documentHashes.push(
      ...records.map((document) => document.sha256),
    );
    const graph = this.graphs.get(projectId);
    if (graph) {
      graph.composition.projectContext.documentCount = workspace.documents.filter(({ role }) => role === 'context').length;
      graph.composition.focusRegulation.documentCount = workspace.documents.filter(({ role }) => role === 'focus_regulation').length;
    }
    for (const document of records) {
      if (document.role === 'context') {
        const changeSet: GraphChangeSet = {
          id: newId('change-set'),
          projectId,
          documentId: document.id,
          title: `Usulan graph dari ${document.title}`,
          summary: 'AI akan menyusun perubahan setelah pipeline dokumen selesai. Tidak ada mutasi graph otomatis.',
          reviewStatus: 'pending',
          createdAt: importedAt,
          operations: [],
        };
        this.graphChangeSets.set(projectId, [...(this.graphChangeSets.get(projectId) ?? []), changeSet]);
      } else {
        const focus: FocusRegulation = {
          id: newId('focus-regulation'),
          projectId,
          documentId: document.id,
          title: document.title,
          version: document.version,
          effectiveDate: document.effectiveDate,
          status: 'processing',
        };
        const delta: PolicyDelta = {
          id: newId('policy-delta'),
          projectId,
          focusRegulationId: focus.id,
          title: `Policy delta · ${document.title}`,
          summary: 'Perubahan terhadap baseline akan tersedia setelah parsing dan compiler selesai.',
          reviewStatus: 'pending',
          createdAt: importedAt,
          changes: [],
          conflictCount: 0,
        };
        focus.policyDeltaId = delta.id;
        this.focusRegulations.set(projectId, [...(this.focusRegulations.get(projectId) ?? []), focus]);
        this.policyDeltas.set(projectId, [...(this.policyDeltas.get(projectId) ?? []), delta]);
      }
    }

    const jobs = records.map((document) => {
      const job: ProcessingJob = {
        id: newId('job-document'),
        kind: 'document_import',
        status: 'running',
        progress: 0.35,
        currentPhase: `Mempertahankan struktur ${document.fileName}`,
        createdAt: importedAt,
        errors: [],
        warnings: [],
      };
      this.jobs.set(job.id, job);
      this.jobDocumentIds.set(job.id, document.id);
      return job;
    });
    return clone({ jobs, manifestErrors: [] });
  }

  async getProcessingJob(jobId: string): Promise<ProcessingJob> {
    await wait();
    const job = this.jobs.get(jobId);
    if (!job) throw new ApiError('NOT_FOUND', 'Job pemrosesan tidak ditemukan.');
    if (job.status === 'running') {
      job.progress = Math.min(1, job.progress + 0.4);
      job.currentPhase = job.progress >= 1 ? 'Selesai' : 'Membangun source anchor';
      if (job.progress >= 1) {
        job.status = 'completed';
        job.completedAt = new Date().toISOString();
        const documentId = this.jobDocumentIds.get(job.id);
        for (const workspace of this.workspaces.values()) {
          const document = workspace.documents.find(({ id }) => id === documentId);
          if (document) {
            document.parserStatus = 'ready';
            document.passageCount = 1;
          }
        }
        if (job.kind === 'compiler') {
          const projectId = this.jobProjectIds.get(job.id);
          const workspace = projectId ? this.workspaces.get(projectId) : undefined;
          if (workspace && workspace.candidates.length === 0) {
            workspace.candidates = clone(demoWorkspace.candidates);
            workspace.stakeholders = clone(demoWorkspace.stakeholders);
            workspace.obligations = clone(demoWorkspace.obligations);
            workspace.assignments = clone(demoWorkspace.assignments);
          }
        }
      }
    }
    return clone(job);
  }

  async startCompiler(projectId: string): Promise<ProcessingJob> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    if (!workspace.documents.some(({ parserStatus }) => parserStatus === 'ready')) {
      throw new ApiError('VALIDATION_FAILED', 'Minimal satu dokumen harus selesai diparsing.');
    }
    const job: ProcessingJob = {
      id: newId('job-compiler'),
      kind: 'compiler',
      status: 'running',
      progress: 0.15,
      currentPhase: 'Mengekstrak kandidat clause dengan source anchor',
      createdAt: new Date().toISOString(),
      errors: [],
      warnings: [],
    };
    this.jobs.set(job.id, job);
    this.jobProjectIds.set(job.id, projectId);
    return clone(job);
  }

  async queueRetrievalIndex(projectId: string): Promise<ProcessingJob> {
    await wait();
    this.requireWorkspace(projectId);
    const job: ProcessingJob = {
      id: newId('job-embedding-index'),
      kind: 'embedding_index',
      status: 'running',
      progress: 0.2,
      currentPhase: 'Membangun index semantic lokal',
      createdAt: new Date().toISOString(),
      errors: [],
      warnings: [],
    };
    this.jobs.set(job.id, job);
    this.jobProjectIds.set(job.id, projectId);
    return clone(job);
  }

  async updateDocumentMetadata(
    projectId: string,
    documentId: string,
    metadata: DocumentMetadataInput,
  ): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const document = workspace.documents.find((item) => item.id === documentId);
    if (!document) throw new ApiError('NOT_FOUND', 'Dokumen tidak ditemukan.');
    Object.assign(document, metadata);
    workspace.project.updatedAt = new Date().toISOString();
    return clone(workspace);
  }

  async reviewCandidate(
    projectId: string,
    candidateId: string,
    patch: CandidatePatch,
  ): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const candidate = workspace.candidates.find((item) => item.id === candidateId);
    if (!candidate) throw new ApiError('NOT_FOUND', 'Kandidat compiler tidak ditemukan.');
    Object.assign(candidate, patch);
    workspace.project.acceptedClauseCount = workspace.candidates.filter(
      ({ reviewStatus }) => reviewStatus === 'accepted' || reviewStatus === 'edited',
    ).length;
    return clone(workspace);
  }

  async updateStakeholder(
    projectId: string,
    stakeholder: StakeholderCard,
  ): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const index = workspace.stakeholders.findIndex(({ id }) => id === stakeholder.id);
    if (index < 0) throw new ApiError('NOT_FOUND', 'Stakeholder tidak ditemukan.');
    workspace.stakeholders[index] = clone({ ...stakeholder, version: stakeholder.version + 1 });
    const snapshot = requireEvidenceSnapshot(workspace);
    snapshot.status = 'draft';
    snapshot.stakeholderModelVersion = newId('stakeholder-model');
    snapshot.version = `draft-${snapshot.stakeholderModelVersion}`;
    return clone(workspace);
  }

  async createStakeholder(projectId: string, stakeholder: StakeholderCard): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    workspace.stakeholders.push(clone({ ...stakeholder, id: stakeholder.id || newId('stakeholder'), version: 1 }));
    requireEvidenceSnapshot(workspace).status = 'draft';
    return clone(workspace);
  }

  async updateRelationship(
    projectId: string,
    relationship: Relationship,
  ): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const index = workspace.relationships.findIndex(({ id }) => id === relationship.id);
    if (index < 0) throw new ApiError('NOT_FOUND', 'Relasi stakeholder tidak ditemukan.');
    workspace.relationships[index] = clone(relationship);
    requireEvidenceSnapshot(workspace).status = 'draft';
    return clone(workspace);
  }

  async createRelationship(projectId: string, relationship: Relationship): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    workspace.relationships.push(clone({ ...relationship, id: relationship.id || newId('relationship'), version: 1 }));
    requireEvidenceSnapshot(workspace).status = 'draft';
    return clone(workspace);
  }

  async createAssumption(projectId: string, assumption: AssumptionEntry): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    workspace.assumptions.push(clone({ ...assumption, id: assumption.id || newId('assumption'), updatedAt: new Date().toISOString() }));
    requireEvidenceSnapshot(workspace).status = 'draft';
    return clone(workspace);
  }

  async updateAssignment(projectId: string, assignment: AssignmentRecord): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const index = workspace.assignments.findIndex(({ id }) => id === assignment.id);
    if (index < 0) throw new ApiError('NOT_FOUND', 'Assignment tidak ditemukan.');
    workspace.assignments[index] = clone(assignment);
    requireEvidenceSnapshot(workspace).status = 'draft';
    return clone(workspace);
  }

  async freezeEvidenceSnapshot(projectId: string): Promise<EvidenceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const pending = workspace.candidates.filter(({ reviewStatus }) => reviewStatus === 'pending');
    if (pending.length > 0) {
      throw new ApiError('VALIDATION_FAILED', 'Selesaikan seluruh kandidat compiler sebelum membekukan evidence.');
    }
    const snapshot = requireEvidenceSnapshot(workspace);
    snapshot.status = 'frozen';
    snapshot.version = `evidence-v${snapshot.stakeholderModelVersion}`;
    snapshot.frozenAt = new Date().toISOString();
    requireScenario(workspace).evidenceSnapshotVersion = snapshot.version;
    return clone(snapshot);
  }

  async createScenarioVersion(
    projectId: string,
    scenario: Scenario,
  ): Promise<WorkspaceSnapshot> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const currentScenario = requireScenario(workspace);
    workspace.scenario = {
      ...clone(scenario),
      version: currentScenario.version + 1,
      updatedAt: new Date().toISOString(),
    };
    workspace.validation = null;
    return clone(workspace);
  }

  async validateScenario(projectId: string): Promise<ScenarioValidation> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    const issues = clone(demoValidation.issues);
    if (workspace.evidenceSnapshot?.status !== 'frozen') {
      issues.unshift({
        id: 'error-snapshot-draft',
        severity: 'error',
        scope: 'compiler',
        title: 'Evidence snapshot belum dibekukan',
        detail: 'Bekukan dokumen, clause, stakeholder, dan asumsi sebelum menjalankan simulasi.',
        targetPath: 'compiler',
      });
    }
    workspace.validation = {
      valid: !issues.some(({ severity }) => severity === 'error'),
      checkedAt: new Date().toISOString(),
      issues,
    };
    return clone(workspace.validation);
  }

  async startSimulation(projectId: string): Promise<SimulationBatch> {
    await wait();
    const workspace = this.requireWorkspace(projectId);
    if (!workspace.validation?.valid) {
      throw new ApiError('VALIDATION_FAILED', 'Validasi skenario harus lulus sebelum simulasi dijalankan.');
    }
    const scenario = requireScenario(workspace);
    const simulation: SimulationBatch = {
      ...clone(demoSimulation),
      id: newId('simulation'),
      scenarioId: scenario.id,
      scenarioVersion: scenario.version,
      status: 'running',
      progress: 0.08,
      completedRuns: 0,
      totalRuns: scenario.runCount,
      startedAt: new Date().toISOString(),
      completedAt: undefined,
      runHash: undefined,
      currentPhase: 'Menginisialisasi state per kewajiban',
    };
    workspace.simulation = simulation;
    workspace.results = null;
    workspace.report = null;
    return clone(simulation);
  }

  async getSimulation(simulationId: string): Promise<SimulationBatch> {
    await wait(140);
    const workspace = this.findSimulationWorkspace(simulationId);
    const simulation = workspace.simulation!;
    if (simulation.status === 'running') {
      simulation.progress = Math.min(1, simulation.progress + 0.34);
      simulation.completedRuns = Math.round(simulation.totalRuns * simulation.progress);
      simulation.currentPhase = simulation.progress < 0.72 ? 'Menjalankan Monte Carlo' : 'Mengagregasi trace dan bottleneck';
      if (simulation.progress >= 1) {
        simulation.status = 'completed';
        simulation.completedAt = new Date().toISOString();
        simulation.runHash = demoResults.runHash;
        simulation.currentPhase = 'Selesai';
        workspace.results = { ...clone(demoResults), simulationId };
        workspace.report = { ...clone(demoReport), simulationId };
        workspace.project.simulationCount += 1;
      }
    }
    return clone(simulation);
  }

  async cancelSimulation(simulationId: string): Promise<SimulationBatch> {
    await wait();
    const workspace = this.findSimulationWorkspace(simulationId);
    const simulation = workspace.simulation!;
    if (simulation.status === 'running' || simulation.status === 'queued') {
      simulation.status = 'cancelled';
      simulation.currentPhase = 'Dibatalkan dengan state konsisten';
      simulation.completedAt = new Date().toISOString();
    }
    return clone(simulation);
  }

  async getResults(simulationId: string): Promise<SimulationResults> {
    await wait();
    const workspace = this.findSimulationWorkspace(simulationId);
    if (!workspace.results) throw new ApiError('CONFLICT', 'Hasil belum tersedia karena simulasi belum selesai.');
    return clone(workspace.results);
  }

  async getLatestReport(simulationId: string): Promise<RiaReport> {
    await wait();
    const workspace = this.findSimulationWorkspace(simulationId);
    if (!workspace.report) throw new ApiError('NOT_FOUND', 'Draft RIA belum tersedia.');
    return clone(workspace.report);
  }

  async createReport(simulationId: string): Promise<RiaReport> {
    await wait();
    const workspace = this.findSimulationWorkspace(simulationId);
    if (!workspace.results) {
      throw new ApiError('CONFLICT', 'Hasil belum tersedia karena simulasi belum selesai.');
    }
    const report = {
      ...clone(demoReport),
      id: newId('report'),
      simulationId,
      generatedAt: new Date().toISOString(),
    };
    workspace.report = report;
    return clone(report);
  }

  async getEntityChat(simulationId: string, stakeholderId: string): Promise<EntityChat> {
    await wait();
    const key = `${simulationId}:${stakeholderId}`;
    const current = this.chats.get(key) ?? {
      chatId: newId('chat'),
      simulationId,
      stakeholderId,
      messages: [
        {
          ...clone(initialDemoChat.messages[0]!),
          id: newId('chat-welcome'),
        },
      ],
    };
    this.chats.set(key, current);
    return clone(current);
  }

  async sendEntityMessage(
    simulationId: string,
    stakeholderId: string,
    content: string,
  ): Promise<ChatMessage> {
    await wait(240);
    const chat = await this.getEntityChat(simulationId, stakeholderId);
    const key = `${simulationId}:${stakeholderId}`;
    const userMessage: ChatMessage = {
      id: newId('chat-user'),
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
      evidenceIds: [],
      evidence: [],
      traceReferences: [],
      synthetic: false,
      modelManifest: null,
    };
    const assistantMessage = createDemoAssistantMessage(content);
    this.chats.set(key, { ...chat, messages: [...chat.messages, userMessage, assistantMessage] });
    return clone(assistantMessage);
  }

  async exportReport(projectId: string, simulationId: string, format: 'markdown' | 'pdf'): Promise<ExportArtifact> {
    await wait();
    this.requireWorkspace(projectId);
    this.findSimulationWorkspace(simulationId);
    return {
      id: `scenario-export-${format}`,
      projectId,
      simulationId,
      reportId: 'scenario-impact-report',
      format,
      fileName: `ReguSim-Impact-Brief-2026.${format === 'markdown' ? 'md' : 'pdf'}`,
      contentType: format === 'markdown' ? 'text/markdown; charset=utf-8' : 'application/pdf',
      downloadPath: format === 'pdf' ? '/ReguSim-Impact-Brief-2026.pdf' : '/ReguSim-Impact-Brief-2026.md',
      sha256: 'scenario-export-checksum',
      sizeBytes: format === 'markdown' ? 2_940 : 15_420,
      downloaded: true,
      createdAt: new Date().toISOString(),
    };
  }

  async backupProject(projectId: string): Promise<ProjectBackupArtifact> {
    await wait();
    this.requireWorkspace(projectId);
    return {
      kind: 'project_backup',
      backupId: `backup_${projectId}`,
      fileName: `${projectId}.regusim-backup`,
      contentType: 'application/vnd.regusim.backup',
      downloadPath: `/scenario/projects/${projectId}/backups/backup_${projectId}`,
      sha256: 'scenario-backup-checksum',
      sizeBytes: 96_240,
      schemaVersion: '1.0.0',
      includesSourceDocuments: true,
      projectId,
      downloaded: true,
      createdAt: new Date().toISOString(),
    };
  }

  async importProjectBackup(file: File, expectedSha256?: string): Promise<ProjectSummary> {
    await wait();
    if (!file.name.toLocaleLowerCase('en-US').endsWith('.regusim-backup')) {
      throw new ApiError('VALIDATION_FAILED', 'Pilih file dengan ekstensi .regusim-backup.');
    }
    if (expectedSha256 && !/^[a-f0-9]{64}$/i.test(expectedSha256.trim())) {
      throw new ApiError('VALIDATION_FAILED', 'Checksum SHA-256 harus berisi tepat 64 karakter hex.');
    }
    const now = new Date().toISOString();
    const project: ProjectSummary = {
      ...clone(demoWorkspace.project),
      id: newId('project-import'),
      name: file.name.replace(/\.regusim-backup$/i, ''),
      status: 'active',
      updatedAt: now,
    };
    this.workspaces.set(project.id, { ...clone(demoWorkspace), project });
    return clone(project);
  }

  async createDiagnosticBundle(
    projectId: string,
    includeDocumentContent: boolean,
  ): Promise<DiagnosticArtifact> {
    await wait();
    this.requireWorkspace(projectId);
    return {
      kind: 'diagnostic_bundle',
      diagnosticId: `diagnostic-${projectId}`,
      projectId,
      fileName: `${projectId}-diagnostic.json`,
      contentType: 'application/json; charset=utf-8',
      downloadPath: `/scenario/diagnostics/diagnostic-${projectId}/download`,
      sha256: 'scenario-diagnostic-checksum',
      sizeBytes: 4_318,
      includesDocumentContent: includeDocumentContent,
      redactions: ['local token', 'absolute project path'],
      downloaded: true,
      createdAt: new Date().toISOString(),
    };
  }

  private requireWorkspace(projectId: string): WorkspaceSnapshot {
    const workspace = this.workspaces.get(projectId);
    if (!workspace) throw new ApiError('NOT_FOUND', 'Proyek tidak ditemukan atau sudah dihapus.');
    return workspace;
  }

  private findSimulationWorkspace(simulationId: string): WorkspaceSnapshot {
    const workspace = [...this.workspaces.values()].find(({ simulation }) => simulation?.id === simulationId);
    if (!workspace) throw new ApiError('NOT_FOUND', 'Simulasi tidak ditemukan.');
    return workspace;
  }

  private setProjectStatus(projectId: string, status: ProjectSummary['status']): ProjectSummary {
    const workspace = this.requireWorkspace(projectId);
    workspace.project.status = status;
    workspace.project.updatedAt = new Date().toISOString();
    return clone(workspace.project);
  }
}

function requireScenario(workspace: WorkspaceSnapshot): Scenario {
  if (!workspace.scenario) {
    throw new ApiError('CONFLICT', 'Skenario belum tersedia untuk proyek ini.');
  }
  return workspace.scenario;
}

function requireEvidenceSnapshot(workspace: WorkspaceSnapshot): EvidenceSnapshot {
  if (!workspace.evidenceSnapshot) {
    throw new ApiError('CONFLICT', 'Evidence snapshot belum tersedia untuk proyek ini.');
  }
  return workspace.evidenceSnapshot;
}
