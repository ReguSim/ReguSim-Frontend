/**
 * Mechanically synchronized wire contract snapshot.
 * Source of truth: backend/contracts/api-contract.v1.json and backend response DTOs,
 * synchronized for the baseline-first contract on 2026-07-16.
 * UI components must never consume these DTOs directly; use mappers.ts.
 */

export const API_CONTRACT_VERSION = '2026-07-14.v1' as const;
export const API_TOKEN_HEADER = 'x-regusim-token' as const;

export interface WireApiEnvelope<T> {
  apiContractVersion: typeof API_CONTRACT_VERSION;
  data: T;
}

export interface WireApiErrorEnvelope {
  apiContractVersion: typeof API_CONTRACT_VERSION;
  error: {
    code: string;
    message: string;
    details: unknown;
    requestId: string;
  };
}

export type WireRuntimeComponentStatus = 'ready' | 'degraded' | 'unavailable';

export interface WireRuntimeDto {
  status: WireRuntimeComponentStatus;
  apiVersion: string;
  apiContractVersion: typeof API_CONTRACT_VERSION;
  mode: 'development' | 'production' | 'test';
  database: {
    status: WireRuntimeComponentStatus;
    engine: 'node:sqlite';
    sqliteVersion: string;
  };
  model: {
    status: WireRuntimeComponentStatus;
    provider: 'ollama' | 'deterministic-fallback';
    model: string | null;
    reason: string | null;
  };
  security: {
    loopbackOnly: true;
    tokenRequired: true;
    telemetryEnabled: false;
  };
}

export type WireId = string;
export type WireProvenanceKind = 'evidence' | 'analyst' | 'template' | 'derived';

export interface WireProvenanceDto {
  kind: WireProvenanceKind;
  evidenceIds: WireId[];
  note?: string;
  confidence?: number;
}

export type WireDataClassification = 'public' | 'internal' | 'confidential' | 'restricted';

export interface WireBaselineBindingDto {
  packId: WireId;
  version: string;
  snapshotHash?: string;
  boundAt: string;
  /** Compatibility fields exposed by earlier development builds. */
  packName?: string;
  versionId?: WireId;
  status?: 'ready' | 'building' | 'unavailable';
  graphNodeCount?: number;
  graphEdgeCount?: number;
  retrievalStatus?: 'ready' | 'building' | 'unavailable';
  embeddingModelDigest?: string | null;
}

export interface WireProjectDto {
  id: WireId;
  name: string;
  description: string;
  policyQuestion: string;
  classification: WireDataClassification;
  retentionDays: number | null;
  status: 'active' | 'archived';
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  baselineBinding?: WireBaselineBindingDto | null;
}

export interface WireProjectSummaryDto extends WireProjectDto {
  counts: {
    documents: number;
    pendingCandidates: number;
    stakeholders: number;
    obligations: number;
    scenarios: number;
    simulations: number;
  };
}

export interface WireSourceAnchorDto {
  documentId: WireId;
  page: number | null;
  section: string | null;
  paragraph: number;
  startOffset: number;
  endOffset: number;
  excerpt: string;
}

export interface WirePassageDto {
  id: WireId;
  projectId: WireId;
  documentId: WireId;
  ordinal: number;
  text: string;
  hierarchy: string[];
  anchor: WireSourceAnchorDto;
}

export type WireDocumentKind = 'pdf' | 'txt' | 'md';

export interface WireDocumentDto {
  id: WireId;
  projectId: WireId;
  originalName: string;
  storedName: string;
  kind: WireDocumentKind;
  sha256: string;
  sizeBytes: number;
  issuer: string | null;
  title: string | null;
  number: string | null;
  publishedAt: string | null;
  effectiveAt: string | null;
  officialStatus: 'draft' | 'official' | 'unknown';
  version: string;
  language: string;
  parserVersion: string;
  status: 'processing' | 'ready' | 'needs_review' | 'failed';
  warnings: string[];
  passageCount: number;
  pageCount: number | null;
  hasTextLayer: boolean | null;
  ocrGenerated: boolean;
  importedAt: string;
  role?: 'context' | 'focus_regulation';
  roleDeclared?: boolean;
}

export type WireClauseModality =
  | 'obligation'
  | 'prohibition'
  | 'right'
  | 'authority'
  | 'definition'
  | 'exception'
  | 'sanction'
  | 'other';

export interface WireCompilerCandidateDto {
  id: WireId;
  projectId: WireId;
  passageId: WireId;
  sourceAnchor: WireSourceAnchorDto;
  modality: WireClauseModality;
  actorCandidate: string;
  action: string;
  object: string | null;
  trigger: string | null;
  deadline: string | null;
  frequency: string | null;
  threshold: string | null;
  exception: string | null;
  sanctionOrConsequence: string | null;
  sector: string | null;
  extractionConfidence: number;
  provenance: WireProvenanceDto;
  reviewStatus: 'pending' | 'accepted' | 'rejected';
  validationIssues: string[];
  reviewerNote: string | null;
  materializedStakeholderId: WireId | null;
  materializedObligationId: WireId | null;
  createdAt: string;
  reviewedAt: string | null;
}

export type WireDistributionDto =
  | { type: 'fixed'; value: number }
  | { type: 'uniform'; min: number; max: number }
  | { type: 'triangular'; min: number; mode: number; max: number }
  | { type: 'categorical'; values: Array<{ value: number; probability: number }> };

export type WireStakeholderRole =
  | 'regulator'
  | 'supervisor'
  | 'implementer'
  | 'regulated_entity'
  | 'intermediary'
  | 'dependency_provider'
  | 'affected_group';

export interface WireStakeholderAttributeDto {
  key: string;
  distribution: WireDistributionDto | null;
  provenance: WireProvenanceDto;
}

export interface WireStakeholderDto {
  id: WireId;
  projectId: WireId;
  name: string;
  aliases: string[];
  type: string;
  sector: string | null;
  jurisdiction: string | null;
  roles: WireStakeholderRole[];
  attributes: WireStakeholderAttributeDto[];
  provenance: WireProvenanceDto;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface WireObligationDto {
  id: WireId;
  projectId: WireId;
  name: string;
  action: string;
  object: string | null;
  trigger: string | null;
  deadline: string | null;
  exception: string | null;
  sanctionOrConsequence: string | null;
  sourceCandidateId: WireId | null;
  provenance: WireProvenanceDto;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface WireStakeholderObligationDto {
  id: WireId;
  projectId: WireId;
  stakeholderId: WireId;
  obligationId: WireId;
  initialState:
    | 'not_assessed'
    | 'assessing'
    | 'clarification_requested'
    | 'preparing'
    | 'compliant'
    | 'partially_compliant'
    | 'delayed'
    | 'objecting'
    | 'non_compliant'
    | 'exempt';
  mandatoryPrerequisiteAssignmentIds: WireId[];
  exemptionConfirmed: boolean;
  provenance: WireProvenanceDto;
}

export type WireRelationshipType =
  | 'regulates'
  | 'supervises'
  | 'depends_on'
  | 'supplies'
  | 'reports_to'
  | 'represents'
  | 'affects'
  | 'competes_with'
  | 'shares_infrastructure_with'
  | 'receives_service_from';

export interface WireRelationshipDto {
  id: WireId;
  projectId: WireId;
  sourceStakeholderId: WireId;
  targetStakeholderId: WireId;
  type: WireRelationshipType;
  strength: WireDistributionDto;
  bidirectional: boolean;
  provenance: WireProvenanceDto;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type WireSimulationEventType =
  | 'regulation_published'
  | 'consultation_opened'
  | 'guidance_issued'
  | 'deadline_approaching'
  | 'effective_date_reached'
  | 'enforcement_notice'
  | 'sanction_applied'
  | 'budget_approved'
  | 'vendor_ready'
  | 'vendor_delayed'
  | 'system_failure'
  | 'peer_adoption_signal'
  | 'public_concern_signal'
  | 'exemption_granted'
  | 'external_shock';

export interface WireScenarioEventDto {
  id: WireId;
  atDay: number;
  type: WireSimulationEventType;
  sourceStakeholderId: WireId | null;
  targetStakeholderIds: WireId[];
  targetObligationIds: WireId[];
  severity: WireDistributionDto;
  payload: Record<string, string | number | boolean | null>;
  provenance: WireProvenanceDto;
  parentEventId: WireId | null;
  hop: number;
}

export interface WireScenarioParameterDto {
  key: string;
  distribution: WireDistributionDto;
  provenance: WireProvenanceDto;
}

export interface WireScenarioDto {
  id: WireId;
  projectId: WireId;
  name: string;
  version: number;
  status: 'draft' | 'ready' | 'frozen';
  policyObjective: string;
  startDate: string;
  horizonDays: number;
  selectedDocumentIds: WireId[];
  stakeholderIds: WireId[];
  obligationIds: WireId[];
  assignmentIds: WireId[];
  parameters: WireScenarioParameterDto[];
  events: WireScenarioEventDto[];
  evidenceSnapshotVersion: string | null;
  ruleSetVersion: string;
  randomSeed: number;
  runCount: number;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export interface WireJobDto {
  id: string;
  projectId: string;
  type:
    | 'document_import'
    | 'compiler'
    | 'embedding_index'
    | 'simulation'
    | 'report'
    | 'backup'
    | 'diagnostics';
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  phase: string;
  cancelRequested: boolean;
  resultRef: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface WireEvidenceSnapshotDto {
  version: string;
  projectId: string;
  documentHashes: string[];
  acceptedCandidateIds: string[];
  stakeholderModelVersion: string;
  createdAt: string;
  valid: boolean;
  invalidatedAt: string | null;
  invalidationReason: string | null;
}

export type WireQuickPreparationStatus = 'awaiting_documents' | 'compiling' | 'ready' | 'blocked';

export interface WireQuickSimulationPreparationDto {
  id: WireId;
  projectId: WireId;
  status: WireQuickPreparationStatus;
  focusDocumentId: WireId | null;
  focusDocumentTitle: string | null;
  policyQuestion: string;
  options: {
    runCount: 100 | 200 | 500 | 1000;
    horizonDays: 30 | 90 | 180;
    profile: 'balanced' | 'deadline_pressure' | 'implementation_stress' | 'edge_case_coverage';
  };
  scope: Array<{
    stakeholderId: WireId;
    name: string;
    type: string;
    reasons: Array<'direct_subject' | 'reporting_recipient' | 'supervisory_authority' | 'sector_dependency' | 'baseline_relation' | 'data_sharing_counterparty'>;
    confidence: number;
  }>;
  obligations: Array<{ id: WireId; label: string; deadline: string | null }>;
  coordinationSignals: string[];
  assumptions: string[];
  evidenceCoverage: { acceptedCandidateCount: number; confidence: number; summary: string };
  warnings: Array<{ code: string; message: string; detail?: string }>;
  blockers: Array<{ code: string; message: string; detail?: string }>;
  scenarioId: WireId | null;
  evidenceSnapshotVersion: string | null;
  policyDeltaIds: WireId[];
  inputHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface WireAssumptionDto {
  id: WireId;
  projectId: WireId;
  scopeType: 'stakeholder' | 'relationship' | 'scenario' | 'rule' | 'event';
  scopeId: WireId;
  key: string;
  distribution: WireDistributionDto;
  provenance: WireProvenanceDto;
  status: 'active' | 'superseded' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface WireAuditEntryDto {
  id: WireId;
  projectId: WireId;
  action: string;
  objectType: string;
  objectId: WireId | null;
  beforeHash: string | null;
  afterHash: string | null;
  previousEntryHash: string | null;
  entryHash: string;
  details: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface WireWorkspaceDto {
  project: WireProjectDto;
  documents: WireDocumentDto[];
  compilerCandidates: WireCompilerCandidateDto[];
  stakeholders: WireStakeholderDto[];
  obligations: WireObligationDto[];
  relationships: WireRelationshipDto[];
  assignments: WireStakeholderObligationDto[];
  scenarios: WireScenarioDto[];
  jobs: WireJobDto[];
  assumptions: WireAssumptionDto[];
  auditEntries: WireAuditEntryDto[];
  evidenceSnapshot: WireEvidenceSnapshotDto | null;
  latestSimulationBatchId: string | null;
}

export interface WireDocumentImportBatchDto {
  jobs: WireJobDto[];
  manifest: {
    updated: WireDocumentDto[];
    errors: Array<{ filename: string; code: string; message: string }>;
  } | null;
}

export type WireGraphOrigin = 'baseline' | 'project_context' | 'focus_regulation' | 'project_overlay';
export type WireGraphReviewStatus = 'pending' | 'approved' | 'rejected';
export type WireGraphChangeStatus = 'added' | 'modified' | 'removed' | 'conflict' | 'unverified';

export interface WireGraphSourceProvenanceDto {
  sourceType: 'context_pack' | 'document' | 'analyst' | 'template';
  sourceId: WireId;
  documentId: WireId | null;
  passageId: WireId | null;
  sourceLocator: WireSourceAnchorDto | null;
  confidence: number;
  issuer: string | null;
  jurisdiction: string | null;
  effectiveDate: string | null;
  validFrom: string | null;
  validTo: string | null;
  version: string;
  reviewStatus: WireGraphReviewStatus;
}

export interface WireGraphNodeDto {
  id: WireId;
  kind: 'entity' | 'obligation' | 'concept';
  label: string;
  data: Record<string, unknown>;
  origin: WireGraphOrigin;
  changeStatus: WireGraphChangeStatus | null;
  provenance: WireGraphSourceProvenanceDto[];
}

export interface WireGraphEdgeDto {
  id: WireId;
  sourceNodeId: WireId;
  targetNodeId: WireId;
  type: string;
  data: Record<string, unknown>;
  origin: WireGraphOrigin;
  changeStatus: WireGraphChangeStatus | null;
  provenance: WireGraphSourceProvenanceDto[];
}

export interface WireProjectGraphDto {
  projectId: WireId;
  baseline: WireBaselineBindingDto;
  approvedOverlayIds: WireId[];
  approvedPolicyDeltaIds: WireId[];
  nodes: WireGraphNodeDto[];
  edges: WireGraphEdgeDto[];
  pendingChangeSetCount: number;
  pendingPolicyDeltaCount: number;
  snapshotHash: string;
  composedAt: string;
}

export interface WireGraphChangeOperationDto {
  id: WireId;
  action: 'add' | 'modify' | 'remove';
  elementType: 'node' | 'edge';
  elementId: WireId;
  before: WireGraphNodeDto | WireGraphEdgeDto | null;
  after: WireGraphNodeDto | WireGraphEdgeDto | null;
  changeStatus: WireGraphChangeStatus;
  sourcePassageId: WireId;
  provenance?: WireGraphSourceProvenanceDto[];
  diagnostic?: string | null;
}

export interface WireGraphChangeSetDto {
  id: WireId;
  projectId: WireId;
  documentId: WireId;
  baseline: WireBaselineBindingDto;
  candidateIds: WireId[];
  reviewStatus: WireGraphReviewStatus;
  reviewerNote: string | null;
  operations: WireGraphChangeOperationDto[];
  createdAt: string;
  reviewedAt: string | null;
}

export interface WireFocusRegulationDto {
  id: WireId;
  projectId: WireId;
  documentId: WireId;
  baseline: WireBaselineBindingDto;
  status: 'processing' | 'ready' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface WirePolicyDeltaDto {
  id: WireId;
  projectId: WireId;
  focusRegulationId: WireId;
  documentId: WireId;
  baseline: WireBaselineBindingDto;
  candidateIds: WireId[];
  reviewStatus: WireGraphReviewStatus;
  reviewerNote: string | null;
  operations: WireGraphChangeOperationDto[];
  createdAt: string;
  reviewedAt: string | null;
}

export interface WireCreateProjectDto {
  name: string;
  description: string;
  policyQuestion: string;
  classification: WireDataClassification;
  retentionDays: number | null;
}

export interface WireUpdateDocumentMetadataDto {
  issuer?: string | null;
  title?: string | null;
  number?: string | null;
  publishedAt?: string | null;
  effectiveAt?: string | null;
  officialStatus?: WireDocumentDto['officialStatus'];
  version?: string;
  language?: string;
}

export interface WireReviewCandidateDto {
  reviewStatus: 'accepted' | 'rejected';
  reviewerNote: string | null;
  actorCandidate?: string;
  action?: string;
  object?: string | null;
  trigger?: string | null;
  deadline?: string | null;
  frequency?: string | null;
  threshold?: string | null;
  exception?: string | null;
  sanctionOrConsequence?: string | null;
  sector?: string | null;
}

export interface WireUpsertScenarioDto {
  name: string;
  policyObjective: string;
  startDate: string;
  horizonDays: number;
  selectedDocumentIds: WireId[];
  stakeholderIds: WireId[];
  obligationIds: WireId[];
  assignmentIds: WireId[];
  parameters: WireScenarioParameterDto[];
  events: Omit<WireScenarioEventDto, 'parentEventId' | 'hop'>[];
  ruleSetVersion: string;
  randomSeed: number;
  runCount: number;
  author: string;
}

export interface WireScenarioValidationDto {
  valid: boolean;
  errors: Array<{ code: string; message: string; path: string }>;
  warnings: Array<{ code: string; message: string; path: string }>;
  evidenceSnapshotVersion: string | null;
}

export type WireObligationState =
  | 'not_assessed'
  | 'assessing'
  | 'clarification_requested'
  | 'preparing'
  | 'compliant'
  | 'partially_compliant'
  | 'delayed'
  | 'objecting'
  | 'non_compliant'
  | 'exempt';

export interface WireProportionIntervalDto {
  proportion: number;
  lower: number;
  upper: number;
}

export interface WireAssignmentAggregateDto {
  assignmentId: WireId;
  stakeholderId: WireId;
  obligationId: WireId;
  stateFrequencies: Record<WireObligationState, number>;
  stateIntervals: Record<WireObligationState, WireProportionIntervalDto>;
  delayedOrNonCompliantFrequency: number;
  medianDaysToCompliant: number | null;
}

export type WireSensitivityScopeDto =
  | { type: 'scenario_parameter'; scenarioId: WireId; key: string }
  | { type: 'stakeholder_attribute'; stakeholderId: WireId; key: string };

export interface WireSensitivityEffectDto {
  factorId: string;
  scope: WireSensitivityScopeDto;
  lowValue: number;
  highValue: number;
  baselineMetric: number;
  lowMetric: number;
  highMetric: number;
  magnitude: number;
  absoluteMagnitude: number;
  direction: 'increases_risk' | 'decreases_risk' | 'neutral';
  lowArmHash: string;
  highArmHash: string;
}

export type WireSensitivityNotPerformedReason =
  | 'APPLICATION_LAYER_NOT_RUN'
  | 'NO_BASELINE_RUNS'
  | 'NO_VARIABLE_FACTORS'
  | 'BATCH_CANCELLED';

export interface WireSensitivityAnalysisDto {
  method: 'one_at_a_time';
  metric: 'delayed_or_non_compliant_rate';
  performed: boolean;
  complete: boolean;
  cancelled: boolean;
  reason: WireSensitivityNotPerformedReason | null;
  commonSeedSequence: boolean;
  seedBase: number;
  seedSequence: number[];
  runsPerArm: number;
  runCapPerArm: number;
  factorCap: number;
  candidateFactorCount: number;
  evaluatedFactorCount: number;
  totalAdditionalRuns: number;
  maximumAdditionalRuns: number;
  capped: boolean;
  effects: WireSensitivityEffectDto[];
  disclaimer: string;
}

export interface WireSimulationAggregateDto {
  runCount: number;
  seedBase: number;
  assignments: WireAssignmentAggregateDto[];
  bottlenecks: Array<{ key: string; frequency: number }>;
  topDrivers: Array<{ key: string; meanContribution: number }>;
  incompleteRunCount: number;
  outlierRunIndices: number[];
  sensitivity: WireSensitivityAnalysisDto;
  converged: boolean | null;
  cancelled: boolean;
  generatedAt: string;
  disclaimer: string;
}

export interface WireSimulationManifestDto {
  scenarioId: string;
  scenarioVersion: number;
  evidenceSnapshotVersion: string;
  documentHashes: string[];
  stakeholderModelVersion: string;
  compilerVersion: string;
  ruleSetVersion: string;
  modelManifest: { provider: string; model: string; version: string } | null;
  embeddingManifest: { provider: string; model: string; version: string } | null;
  applicationVersion: string;
  seedBase: number;
  locale: string;
  timezone: string;
  sourceComposition?: {
    baseline: WireBaselineBindingDto;
    approvedOverlayIds: WireId[];
    approvedPolicyDeltaIds: WireId[];
    focusRegulationDocumentIds: WireId[];
    graphSnapshotHash: string;
  };
}

export interface WireSimulationBatchDto {
  id: string;
  projectId: string;
  scenarioId: string;
  scenarioVersion: number;
  status: WireJobDto['status'];
  runCount: number;
  completedRuns: number;
  cancelRequested: boolean;
  seedBase: number;
  jobId: string;
  aggregate: WireSimulationAggregateDto | null;
  manifest: WireSimulationManifestDto;
  createdAt: string;
  completedAt: string | null;
}

export interface WireSimulationAssignmentResultDto {
  assignmentId: WireId;
  stakeholderId: WireId;
  stakeholderName: string;
  obligationId: WireId;
  obligationName: string;
  obligationAction: string;
  stateFrequencies: Record<WireObligationState, number>;
  stateIntervals: Record<WireObligationState, WireProportionIntervalDto>;
  likelyState: WireObligationState;
  likelyStateFrequency: number;
  delayedOrNonCompliantFrequency: number;
  timeToCompliantDays: {
    p10: number | null;
    p50: number | null;
    p90: number | null;
    observedRunCount: number;
    totalRunCount: number;
    population: 'persisted_runs_reaching_compliant';
    method: 'linear_interpolation_r7';
  };
  medianDaysToCompliant: number | null;
  evidenceIds: WireId[];
}

export interface WireSimulationStakeholderReactionDto {
  stakeholderId: WireId;
  stakeholderName: string;
  stance: 'supportive' | 'neutral' | 'concerned' | 'resistant';
  ruleClassification: WireRegulatoryImpactClassification;
  stanceProbabilities: WireStanceProbabilitiesDto;
  conflictCandidateIds: WireId[];
  modeledRisk: number;
  modeledReadiness: number;
  confidence: number;
  influence: number | null;
  reasoningFactors: WireStakeholderStanceReasonDto[];
  reasoning: string[];
  likelyActions: string[];
  concerns: string[];
  simulatedQuote: string;
  evidenceIds: WireId[];
  limitation: string;
}

export interface WireStakeholderStanceReasonDto {
  id: WireId;
  effect: 'supports' | 'neutral' | 'raises_concern' | 'raises_objection';
  category: 'rule_alignment' | 'rule_conflict' | 'rule_overlap' | 'additional_obligation' | 'monte_carlo_outcome' | 'evidence_gap';
  summary: string;
  focusAtomId: WireId | null;
  baselineAtomId: WireId | null;
  focusRule: string | null;
  baselineRule: string | null;
  patternId: string | null;
  confidence: number;
  evidenceIds: WireId[];
}

export type WireRegulatoryImpactClassification =
  | 'aligned'
  | 'additive'
  | 'overlap'
  | 'conflict'
  | 'needs_harmonization'
  | 'insufficient_evidence';

export interface WireStanceProbabilitiesDto {
  supportive: number;
  neutral: number;
  concerned: number;
  resistant: number;
}

export interface WireRegulatoryRuleAtomDto {
  id: WireId;
  documentId: WireId | null;
  issuer: string | null;
  modality: string;
  subject: {
    type: string | null;
    label: string | null;
    resolutionStatus: 'resolved' | 'needs_review';
  };
  action: string;
  object: string | null;
  trigger: string | null;
  deadline: string | null;
  frequency: string | null;
  threshold: string | null;
  exception: string | null;
  sanctionOrConsequence: string | null;
  sectors: string[];
  applicabilityConditions: string[];
  implementationDependencies: string[];
  effectiveAt: string | null;
  evidenceIds: WireId[];
  sourceAnchors: Array<{
    documentId: WireId;
    page: number | null;
    section: string | null;
    paragraph: number;
    startOffset: number;
    endOffset: number;
    excerpt: string;
  }>;
  confidence: number;
  reviewStatus: 'approved' | 'needs_review' | 'unverified';
  source: 'baseline' | 'project_context' | 'focus_regulation' | 'project_overlay';
}

export interface WireRegulatoryConflictCandidateDto {
  id: WireId;
  patternId:
    | 'obligation_vs_prohibition'
    | 'incompatible_obligations'
    | 'authority_overlap'
    | 'definition_inconsistency'
    | 'reporting_duplication_or_inconsistency'
    | 'deadline_incompatibility'
    | 'scope_overlap'
    | 'implementation_dependency_gap';
  classification: Exclude<WireRegulatoryImpactClassification, 'aligned' | 'additive'>;
  focusAtomIds: WireId[];
  baselineAtomIds: WireId[];
  stakeholderIds: WireId[];
  severity: number;
  confidence: number;
  rationale: string;
  deterministicSignals: string[];
  evidenceIds: WireId[];
  reviewStatus: 'machine_candidate' | 'needs_review' | 'approved' | 'rejected';
}

export interface WireRegulatoryImpactMapDto {
  methodologyVersion: 'regusim-rule-impact/1.0';
  focusRuleAtomIds: WireId[];
  baselineRuleAtomIds: WireId[];
  atoms: WireRegulatoryRuleAtomDto[];
  conflictCandidates: WireRegulatoryConflictCandidateDto[];
  stakeholders: Array<{
    stakeholderId: WireId;
    stakeholderName: string;
    profileId: WireId | null;
    simulationCoverage: 'modeled' | 'not_in_scenario';
    coverageStatus: 'covered' | 'partial' | 'unverified';
    classification: WireRegulatoryImpactClassification;
    affectedByFocusAtomIds: WireId[];
    relevantBaselineAtomIds: WireId[];
    conflictCandidateIds: WireId[];
    stance: 'supportive' | 'neutral' | 'concerned' | 'resistant' | 'not_modeled';
    stanceProbabilities: WireStanceProbabilitiesDto | null;
    modeledRisk: number | null;
    modeledReadiness: number | null;
    confidence: number;
    evidenceIds: WireId[];
    assumptionKeys: string[];
    reasoningFactors: WireStakeholderStanceReasonDto[];
    explanation: string[];
  }>;
  links: Array<{
    id: WireId;
    sourceId: WireId;
    targetId: WireId;
    relation: 'affects' | 'overlaps_with' | 'conflicts_with' | 'requires_harmonization';
    candidateIds: WireId[];
    evidenceIds: WireId[];
  }>;
  limitations: string[];
}

export interface WireSimulationRunSummaryDto {
  runIndex: number;
  seed: number;
  delayedCount: number;
  nonCompliantCount: number;
  compliantOrExemptCount: number;
  transitionCount: number;
  eventCount: number;
  processedEventCount: number;
  complete: boolean;
  truncatedReason: string | null;
  manifestHash: string;
}

export interface WireSimulationTimelineEntryDto {
  eventId: WireId;
  day: number;
  type: string;
  sourceStakeholderId: WireId | null;
  targetStakeholderIds: WireId[];
  targetObligationIds: WireId[];
  severity: WireDistributionDto;
  evidenceIds: WireId[];
}

export interface WireSimulationAssumptionDto {
  id: WireId;
  scopeType: 'stakeholder' | 'relationship' | 'scenario' | 'rule' | 'event';
  scopeId: WireId;
  key: string;
  distribution: WireDistributionDto;
  provenance: WireProvenanceDto;
  status: 'active' | 'superseded' | 'rejected';
  source:
    | 'register_snapshot'
    | 'scenario_snapshot'
    | 'stakeholder_snapshot'
    | 'relationship_snapshot'
    | 'event_snapshot';
}

export interface WireSimulationResultsDto extends WireSimulationBatchDto {
  aggregate: WireSimulationAggregateDto;
  stateDistribution: Record<WireObligationState, number>;
  obligations: WireSimulationAssignmentResultDto[];
  drivers: {
    topDrivers: Array<{ key: string; meanContribution: number }>;
    bottlenecks: Array<{ key: string; frequency: number }>;
    sensitivity: WireSensitivityAnalysisDto;
  };
  reactions: WireSimulationStakeholderReactionDto[];
  /** Absent only when talking to a pre-impact-map local backend. */
  impactMap?: WireRegulatoryImpactMapDto;
  timeline: WireSimulationTimelineEntryDto[];
  traces: {
    availableRunCount: number;
    runs: WireSimulationRunSummaryDto[];
    outlierRuns: WireSimulationRunSummaryDto[];
    traceEndpointTemplate: string;
  };
  assumptions: WireSimulationAssumptionDto[];
  limitations: string[];
  generatedAt: string;
}

export interface WireFactorSnapshotDto {
  legalExposure: number;
  enforcementIntensity: number;
  sanctionSeverity: number;
  incentiveAlignment: number;
  peerPressure: number;
  regulatoryClarity: number;
  complianceCost: number;
  readiness: number;
  dependencyGap: number;
  uncertainty: number;
  timelinePressure: number;
  operationalDisruption: number;
  compliancePressure: number;
  implementationFriction: number;
  netFeasibility: number;
}

export interface WireTransitionTraceDto {
  id: string;
  stakeholderId: string;
  obligationId: string;
  before: WireObligationState;
  after: WireObligationState;
  eventId: string;
  eventType: WireSimulationEventType;
  simulationDay: number;
  ruleId: string;
  ruleSetVersion: string;
  factors: WireFactorSnapshotDto;
  transitionProbability: number;
  sampledValue: number | null;
  seed: number;
  reasonCode: string;
  evidenceIds: string[];
  assumptionIds: string[];
}

export interface WireSimulationRunTraceDto {
  runIndex: number;
  seed: number;
  finalStates: Record<string, WireObligationState>;
  transitions: WireTransitionTraceDto[];
  timeToCompliant: Record<string, number | null>;
  bottlenecks: Record<string, number>;
  driverTotals: Record<string, number>;
  driverObservationCount: number;
  processedEventCount: number;
  complete: boolean;
  truncatedReason: string | null;
  manifestHash: string;
}

export interface WireReportClaimDto {
  id: WireId;
  category: 'FACT' | 'ANALYST_ASSUMPTION' | 'TEMPLATE_DEFAULT' | 'DERIVED' | 'SIMULATED' | 'LLM_NARRATIVE';
  text: string;
  evidenceIds: WireId[];
  assumptionKeys: string[];
}

export interface WireStructuredReportDto {
  version: 'regusim-ria/1.0';
  title: string;
  projectId: WireId;
  simulationBatchId: WireId;
  scenario: {
    id: WireId;
    name: string;
    version: number;
    policyObjective: string;
  };
  claims: WireReportClaimDto[];
  sections: Array<{
    id: string;
    title: string;
    narrative: string;
    claimIds: WireId[];
  }>;
  evidenceIndex: Array<{
    id: WireId;
    documentId: WireId;
    documentTitle: string;
    page: number | null;
    section: string | null;
    paragraph: number | null;
    excerpt: string;
  }>;
  metrics: {
    runCount: number;
    completedRuns: number;
    stateDistribution: Record<WireObligationState, number>;
    bottlenecks: Array<{ key: string; frequency: number }>;
    sensitivity: WireSensitivityAnalysisDto;
  };
  reactions: WireSimulationStakeholderReactionDto[];
  obligationImpacts?: WireSimulationAssignmentResultDto[];
  coordinationCandidates?: WireRegulatoryConflictCandidateDto[];
  timeline?: WireSimulationTimelineEntryDto[];
  assumptions: WireSimulationAssumptionDto[];
  manifest: WireSimulationManifestDto;
  limitations: string[];
}

export interface WireReportDto {
  id: string;
  simulationBatchId: string;
  structured: WireStructuredReportDto;
  markdown: string;
  narrativeProvider: 'ollama' | 'deterministic-fallback';
  modelManifest: { provider: string; model: string; version: string } | null;
  promptManifest: { id: string; version: string };
  createdAt: string;
}

export interface WireChatMessageDto {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  evidenceIds: string[];
  evidenceAnchors: WireChatEvidenceAnchorDto[];
  traceReferences: WireChatTraceReferenceDto[];
  limitation: string | null;
  modelManifest: { provider: string; model: string; version: string } | null;
  createdAt: string;
}

export interface WireChatEvidenceAnchorDto {
  passageId: string;
  documentTitle: string;
  sourceAnchor: WireSourceAnchorDto;
}

export interface WireChatTraceReferenceDto {
  traceId: string;
  runIndex: number;
  outlier: boolean;
  seed: number;
  stakeholderId: string;
  obligationId: string;
  before: WireObligationState;
  after: WireObligationState;
  eventId: string;
  eventType: WireSimulationEventType;
  simulationDay: number;
  ruleId: string;
  ruleSetVersion: string;
  reasonCode: string;
  sampledValue: number | null;
  transitionProbability: number;
  regulatoryEvidenceIds: string[];
  assumptionIds: string[];
}

export interface WireChatDto {
  chatId: string | null;
  simulationBatchId: string;
  stakeholderId: string;
  messages: WireChatMessageDto[];
}

export interface WireExportArtifactDto {
  id: string;
  projectId: string;
  simulationBatchId: string;
  reportId: string;
  kind: 'markdown' | 'pdf';
  filename: string;
  contentType: 'text/markdown; charset=utf-8' | 'application/pdf';
  downloadPath: string;
  sha256: string;
  sizeBytes: number;
  createdAt: string;
}

export interface WireBackupDto {
  id: string;
  projectId: string;
  filename: string;
  contentType: 'application/vnd.regusim.backup';
  downloadPath: string;
  sha256: string;
  sizeBytes: number;
  schemaVersion: number;
  includesSourceDocuments: boolean;
  createdAt: string;
}

export interface WireDiagnosticBundleDto {
  id: string;
  projectId: string | null;
  filename: string;
  contentType: 'application/json; charset=utf-8';
  downloadPath: string;
  sha256: string;
  sizeBytes: number;
  rawContentIncluded: boolean;
  redactions: string[];
  createdAt: string;
}
