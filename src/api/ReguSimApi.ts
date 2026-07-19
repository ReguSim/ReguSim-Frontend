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
  QuickSimulationOptions,
  QuickSimulationPreparation,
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

export interface ReguSimApi {
  getRuntime(signal?: AbortSignal): Promise<RuntimeStatus>;
  listProjects(signal?: AbortSignal): Promise<ProjectSummary[]>;
  createProject(input: CreateProjectInput, signal?: AbortSignal): Promise<ProjectSummary>;
  archiveProject(projectId: string, signal?: AbortSignal): Promise<ProjectSummary>;
  restoreProject(projectId: string, signal?: AbortSignal): Promise<ProjectSummary>;
  deleteProject(projectId: string, confirmation: string, signal?: AbortSignal): Promise<void>;
  restoreProjectBackup(projectId: string, backupId: string, signal?: AbortSignal): Promise<ProjectSummary>;
  getWorkspace(projectId: string, signal?: AbortSignal): Promise<WorkspaceSnapshot>;
  prepareQuickSimulation(projectId: string, options?: QuickSimulationOptions, signal?: AbortSignal): Promise<QuickSimulationPreparation>;
  runQuickSimulation(projectId: string, preparationId: string, signal?: AbortSignal): Promise<SimulationBatch>;
  getProjectGraph(projectId: string, signal?: AbortSignal): Promise<ProjectGraph>;
  listGraphChangeSets(projectId: string, signal?: AbortSignal): Promise<GraphChangeSet[]>;
  reviewGraphChangeSet(
    projectId: string,
    changeSetId: string,
    reviewStatus: 'approved' | 'rejected',
    reviewerNote?: string,
    signal?: AbortSignal,
  ): Promise<GraphChangeSet>;
  listFocusRegulations(projectId: string, signal?: AbortSignal): Promise<FocusRegulation[]>;
  listPolicyDeltas(projectId: string, signal?: AbortSignal): Promise<PolicyDelta[]>;
  reviewPolicyDelta(
    projectId: string,
    policyDeltaId: string,
    reviewStatus: 'approved' | 'rejected',
    reviewerNote?: string,
    signal?: AbortSignal,
  ): Promise<PolicyDelta>;
  getPassage(projectId: string, passageId: string, signal?: AbortSignal): Promise<PassageRecord>;
  importDocuments(projectId: string, items: DocumentImportItem[], signal?: AbortSignal): Promise<DocumentImportBatch>;
  getProcessingJob(jobId: string, signal?: AbortSignal): Promise<ProcessingJob>;
  startCompiler(projectId: string, signal?: AbortSignal): Promise<ProcessingJob>;
  queueRetrievalIndex(projectId: string, signal?: AbortSignal): Promise<ProcessingJob>;
  updateDocumentMetadata(
    projectId: string,
    documentId: string,
    metadata: DocumentMetadataInput,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot>;
  reviewCandidate(
    projectId: string,
    candidateId: string,
    patch: CandidatePatch,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot>;
  updateStakeholder(
    projectId: string,
    stakeholder: StakeholderCard,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot>;
  createStakeholder(projectId: string, stakeholder: StakeholderCard, signal?: AbortSignal): Promise<WorkspaceSnapshot>;
  updateRelationship(
    projectId: string,
    relationship: Relationship,
    signal?: AbortSignal,
  ): Promise<WorkspaceSnapshot>;
  createRelationship(projectId: string, relationship: Relationship, signal?: AbortSignal): Promise<WorkspaceSnapshot>;
  createAssumption(projectId: string, assumption: AssumptionEntry, signal?: AbortSignal): Promise<WorkspaceSnapshot>;
  updateAssignment(projectId: string, assignment: AssignmentRecord, signal?: AbortSignal): Promise<WorkspaceSnapshot>;
  freezeEvidenceSnapshot(projectId: string, signal?: AbortSignal): Promise<EvidenceSnapshot>;
  createScenarioVersion(projectId: string, scenario: Scenario, signal?: AbortSignal): Promise<WorkspaceSnapshot>;
  validateScenario(projectId: string, scenarioId: string, signal?: AbortSignal): Promise<ScenarioValidation>;
  startSimulation(projectId: string, scenarioId: string, signal?: AbortSignal): Promise<SimulationBatch>;
  getSimulation(simulationId: string, signal?: AbortSignal): Promise<SimulationBatch>;
  cancelSimulation(simulationId: string, signal?: AbortSignal): Promise<SimulationBatch>;
  getResults(simulationId: string, signal?: AbortSignal): Promise<SimulationResults>;
  getLatestReport(simulationId: string, signal?: AbortSignal): Promise<RiaReport>;
  createReport(simulationId: string, signal?: AbortSignal): Promise<RiaReport>;
  getEntityChat(simulationId: string, stakeholderId: string, signal?: AbortSignal): Promise<EntityChat>;
  sendEntityMessage(
    simulationId: string,
    stakeholderId: string,
    content: string,
    signal?: AbortSignal,
  ): Promise<ChatMessage>;
  exportReport(projectId: string, simulationId: string, format: 'markdown' | 'pdf', signal?: AbortSignal): Promise<ExportArtifact>;
  backupProject(projectId: string, signal?: AbortSignal): Promise<ProjectBackupArtifact>;
  importProjectBackup(file: File, expectedSha256?: string, signal?: AbortSignal): Promise<ProjectSummary>;
  createDiagnosticBundle(
    projectId: string,
    includeDocumentContent: boolean,
    signal?: AbortSignal,
  ): Promise<DiagnosticArtifact>;
}
