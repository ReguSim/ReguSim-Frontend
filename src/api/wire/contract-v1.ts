/**
 * Mechanically synchronized wire contract snapshot.
 * Source of truth: backend/contracts/api-contract.v1.json at backend commit 0a6762a.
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
  importedAt: string;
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
  distribution: WireDistributionDto;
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
  mandatoryPrerequisiteIds: WireId[];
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
  type: 'document_import' | 'compiler' | 'simulation' | 'report' | 'backup' | 'diagnostics';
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
  evidenceSnapshot: WireEvidenceSnapshotDto | null;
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
  exception?: string | null;
  sanctionOrConsequence?: string | null;
}

export interface WireUpsertScenarioDto {
  name: string;
  policyObjective: string;
  startDate: string;
  horizonDays: number;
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
