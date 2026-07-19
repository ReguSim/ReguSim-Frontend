export type DataClassification = 'public' | 'internal' | 'confidential' | 'restricted';
export type ProjectStatus = 'active' | 'archived';
export type Provenance = 'evidence' | 'analyst' | 'template' | 'derived';
export type ReviewStatus = 'pending' | 'accepted' | 'edited' | 'rejected';
export type ConfidenceBand = 'high' | 'medium' | 'low';
export type DocumentRole = 'context' | 'focus_regulation';
export type GraphOrigin = 'baseline' | 'project_context' | 'focus_regulation' | 'project_overlay';
export type GraphReviewStatus = 'pending' | 'approved' | 'rejected' | 'unverified';
export type GraphChangeStatus = 'unchanged' | 'added' | 'modified' | 'removed' | 'conflict' | 'unverified';

export interface BaselineBinding {
  packId: string;
  packName: string;
  versionId: string;
  version: string;
  snapshotHash?: string;
  boundAt: string;
  status: 'ready' | 'building' | 'unavailable';
  graphNodeCount: number;
  graphEdgeCount: number;
  retrievalStatus: 'ready' | 'building' | 'unavailable';
  embeddingModelDigest?: string;
}

export interface RuntimeStatus {
  api: 'ready' | 'degraded' | 'offline';
  model: 'ready' | 'missing' | 'loading' | 'offline';
  database: 'ready' | 'migrating' | 'error';
  offline: boolean;
  appVersion: string;
  schemaVersion: string;
  modelLabel?: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  policyQuestion: string;
  classification: DataClassification;
  retentionDays: number | null;
  status: ProjectStatus;
  updatedAt: string;
  documentCount: number;
  acceptedClauseCount: number;
  simulationCount: number;
  baselineBinding: BaselineBinding | null;
}

export interface CreateProjectInput {
  name: string;
  policyQuestion: string;
  classification: DataClassification;
  retentionDays: number | null;
}

export interface SourceAnchor {
  documentId: string;
  passageId: string;
  documentTitle?: string;
  page?: number;
  section?: string;
  paragraph?: number;
  quote: string;
}

export interface PassageRecord extends SourceAnchor {
  hierarchy: string[];
  text: string;
  previousPassageId?: string;
  nextPassageId?: string;
  ocrGenerated: boolean;
}

export interface DocumentRecord {
  id: string;
  fileName: string;
  title: string;
  issuer: string;
  documentNumber?: string;
  documentType: 'regulation' | 'draft_regulation' | 'guidance' | 'study' | 'supporting';
  status: 'draft' | 'official' | 'unknown';
  version: string;
  language: string;
  publicationDate?: string;
  effectiveDate?: string;
  importedAt: string;
  sha256: string;
  pageCount?: number;
  passageCount: number | null;
  parserStatus: 'queued' | 'parsing' | 'ready' | 'needs_review' | 'failed';
  parserVersion: string;
  warnings: string[];
  ocrGenerated: boolean | null;
  role: DocumentRole;
  roleDeclared?: boolean;
}

export interface DocumentMetadataInput {
  title: string;
  issuer: string;
  documentNumber?: string;
  documentType: DocumentRecord['documentType'];
  status: DocumentRecord['status'];
  version: string;
  language: string;
  publicationDate?: string;
  effectiveDate?: string;
}

export interface DocumentImportItem {
  file: File;
  metadata: DocumentMetadataInput;
  role: DocumentRole;
}

export interface ProcessingJob {
  id: string;
  kind:
    | 'document_import'
    | 'compiler'
    | 'embedding_index'
    | 'simulation'
    | 'report'
    | 'backup'
    | 'diagnostics';
  status: 'queued' | 'running' | 'completed' | 'cancelled' | 'failed';
  progress: number;
  currentPhase: string;
  createdAt: string;
  completedAt?: string;
  errors: string[];
  warnings: string[];
}

export interface DocumentImportBatch {
  jobs: ProcessingJob[];
  manifestErrors: Array<{ fileName: string; code: string; message: string }>;
}

export type ClauseModality =
  | 'obligation'
  | 'prohibition'
  | 'right'
  | 'authority'
  | 'definition'
  | 'exception'
  | 'sanction'
  | 'other';

export interface CompilerCandidate {
  id: string;
  modality: ClauseModality;
  actorName: string;
  action: string;
  object?: string;
  trigger?: string;
  deadline?: string;
  frequency?: string;
  threshold?: string;
  exception?: string;
  sanction?: string;
  sector?: string;
  confidence: number;
  reviewStatus: ReviewStatus;
  provenance: Provenance;
  evidence: SourceAnchor[];
  validationIssues: string[] | null;
}

export interface CandidatePatch {
  actorName?: string;
  action?: string;
  object?: string;
  trigger?: string;
  deadline?: string;
  frequency?: string;
  threshold?: string;
  exception?: string;
  sanction?: string;
  sector?: string;
  reviewStatus?: ReviewStatus;
}

export type StakeholderRole =
  | 'regulator'
  | 'supervisor'
  | 'implementer'
  | 'regulated_entity'
  | 'intermediary'
  | 'dependency_provider'
  | 'affected_group';

export type Distribution =
  | { type: 'fixed'; value: number }
  | { type: 'triangular'; min: number; mode: number; max: number }
  | { type: 'uniform'; min: number; max: number }
  | { type: 'categorical'; values: Array<{ value: number; probability: number }> };

export interface StakeholderAttribute {
  key: string;
  label: string;
  distribution: Distribution | null;
  provenance: Provenance | 'unknown';
  confidence: number | null;
  evidenceIds: string[];
  note?: string;
}

export interface StakeholderCard {
  id: string;
  name: string;
  aliases: string[];
  type: 'institution' | 'industry' | 'vendor' | 'public_group';
  sector: string;
  jurisdiction: string;
  roles: StakeholderRole[];
  obligationIds: string[];
  attributes: StakeholderAttribute[];
  initialStance: 'support' | 'conditional' | 'neutral' | 'oppose' | 'unclear';
  evidenceCoverage: number;
  provenance: {
    kind: Provenance;
    evidenceIds: string[];
    note?: string;
    confidence?: number;
  };
  version: number;
}

export interface Relationship {
  id: string;
  sourceId: string;
  targetId: string;
  type:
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
  strength: Distribution;
  confidence: number;
  provenance: Provenance;
  evidenceIds: string[];
  rationale?: string;
  bidirectional: boolean;
  version: number;
}

export interface AssumptionEntry {
  id: string;
  scope: 'stakeholder' | 'relationship' | 'scenario' | 'rule';
  objectId: string;
  label: string;
  value: Distribution | string | number;
  provenance: Exclude<Provenance, 'evidence'>;
  rationale: string;
  evidenceIds: string[];
  confidence: number | null;
  owner: string;
  updatedAt: string;
}

export interface EvidenceSnapshot {
  id: string;
  version: string;
  status: 'draft' | 'frozen';
  documentHashes: string[];
  acceptedCandidateIds: string[];
  stakeholderModelVersion: string;
  createdAt: string;
  frozenAt?: string;
}

export type QuickPreparationStatus = 'awaiting_documents' | 'compiling' | 'ready' | 'blocked';
export type QuickScenarioProfile =
  | 'balanced'
  | 'deadline_pressure'
  | 'implementation_stress'
  | 'edge_case_coverage';

export interface QuickSimulationOptions {
  runCount: 100 | 200 | 500 | 1000;
  horizonDays: 30 | 90 | 180;
  profile: QuickScenarioProfile;
}

export type QuickScopeReason =
  | 'direct_subject'
  | 'reporting_recipient'
  | 'supervisory_authority'
  | 'sector_dependency'
  | 'baseline_relation'
  | 'data_sharing_counterparty';

export interface QuickSimulationPreparation {
  id: string;
  projectId: string;
  status: QuickPreparationStatus;
  focusDocumentId: string | null;
  focusDocumentTitle: string | null;
  policyQuestion: string;
  options: QuickSimulationOptions;
  scope: Array<{
    stakeholderId: string;
    name: string;
    type: string;
    reasons: QuickScopeReason[];
    confidence: number;
  }>;
  obligations: Array<{ id: string; label: string; deadline: string | null }>;
  coordinationSignals: string[];
  assumptions: string[];
  evidenceCoverage: { acceptedCandidateCount: number; confidence: number; summary: string };
  warnings: Array<{ code: string; message: string; detail?: string }>;
  blockers: Array<{ code: string; message: string; detail?: string }>;
  scenarioId: string | null;
  evidenceSnapshotVersion: string | null;
  policyDeltaIds: string[];
  inputHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface ObligationRecord {
  id: string;
  name: string;
  action: string;
  object?: string;
  trigger?: string;
  deadline?: string;
  exception?: string;
  sanction?: string;
  provenance: Provenance;
  evidenceIds: string[];
  version: number;
}

export interface AssignmentRecord {
  id: string;
  stakeholderId: string;
  obligationId: string;
  initialState: ObligationState;
  mandatoryPrerequisiteIds: string[];
  exemptionConfirmed: boolean;
  provenance: Provenance;
  evidenceIds: string[];
}

export type ScenarioParameterKey =
  | 'enforcement_intensity'
  | 'sanction_severity'
  | 'guidance_clarity'
  | 'support_incentive_level'
  | 'peer_pressure'
  | 'clarity_event_multiplier'
  | 'timeline_pressure';

export interface ScenarioParameter {
  key: ScenarioParameterKey;
  label: string;
  distribution: Distribution;
  provenance: Provenance;
  note: string;
  evidenceIds?: string[];
  confidence?: number;
}

export interface ScenarioEvent {
  id: string;
  type:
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
  date: string;
  label: string;
  provenance: Provenance;
  evidenceIds?: string[];
  confidence?: number;
  rationale?: string;
  sourceStakeholderId?: string;
  targetStakeholderIds: string[];
  targetObligationIds: string[];
  parentEventId?: string;
  atDay: number;
  severity: Distribution;
  payload: Record<string, string | number | boolean | null>;
  hop: number;
}

export interface Scenario {
  id: string;
  projectId: string;
  name: string;
  version: number;
  status: 'draft' | 'ready' | 'frozen';
  policyObjective: string;
  startDate: string;
  horizonDays: number;
  runCount: number;
  baseSeed: number;
  ruleSetVersion: string;
  evidenceSnapshotVersion: string | null;
  selectedDocumentIds: string[];
  selectedStakeholderIds: string[];
  selectedObligationIds: string[];
  assignmentIds: string[];
  seedPolicy: 'fixed_sequence';
  parameters: ScenarioParameter[];
  events: ScenarioEvent[];
  author: string;
  createdAt: string;
  updatedAt: string;
  sourceComposition?: SourceComposition;
}

export interface ScenarioValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  scope: 'document' | 'compiler' | 'stakeholder' | 'scenario' | 'rule';
  title: string;
  detail: string;
  targetPath: string;
}

export interface ScenarioValidation {
  valid: boolean;
  checkedAt: string;
  issues: ScenarioValidationIssue[];
}

export type SimulationStatus = 'not_started' | 'queued' | 'running' | 'completed' | 'cancelled' | 'failed';

export interface SimulationBatch {
  id: string;
  scenarioId: string;
  scenarioVersion: number;
  status: SimulationStatus;
  progress: number;
  completedRuns: number;
  totalRuns: number;
  startedAt?: string;
  completedAt?: string;
  runHash?: string;
  currentPhase?: string;
  manifest?: SimulationManifest;
}

export interface SimulationManifest {
  applicationVersion: string;
  schemaVersion: string;
  scenarioId: string;
  scenarioVersion: number;
  ruleSetVersion: string;
  evidenceSnapshotVersion: string;
  stakeholderModelVersion: string;
  documentHashes: string[];
  modelManifestId: string;
  embeddingManifestId: string;
  seedPolicy: string;
  baseSeed: number;
  locale: string;
  timezone: string;
  baselineBinding?: Pick<BaselineBinding, 'packId' | 'versionId' | 'version'>;
  approvedOverlayIds?: string[];
  approvedOverlayHash?: string;
  approvedPolicyDeltaId?: string;
  approvedPolicyDeltaHash?: string;
  sourceComposition?: SimulationSourceComposition;
}

export interface SimulationSourceComposition {
  baseline: {
    packId: string;
    version: string;
    snapshotHash: string;
    boundAt: string;
  };
  approvedOverlayIds: string[];
  approvedPolicyDeltaIds: string[];
  focusRegulationDocumentIds: string[];
  graphSnapshotHash: string;
}

export type ObligationState =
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

export interface StateFrequency {
  state: ObligationState;
  count: number;
  frequency: number;
}

export interface ResultMetric {
  id: string;
  label: string;
  value: string;
  detail: string;
  tone: 'neutral' | 'positive' | 'warning' | 'danger';
}

export interface Driver {
  key: string;
  label: string;
  direction: 'pressure' | 'friction';
  magnitude: number;
  provenance: Provenance;
}

export interface EntityReaction {
  stakeholderId: string;
  stakeholderName: string;
  stance: 'supportive' | 'neutral' | 'concerned' | 'resistant';
  ruleClassification: RegulatoryImpactClassification;
  stanceProbabilities: StanceProbabilities;
  conflictCandidateIds: string[];
  modeledRisk: number;
  modeledReadiness: number;
  confidence: number;
  influence: number | null;
  reasoningFactors: StakeholderStanceReason[];
  reasoning: string[];
  likelyActions: string[];
  concerns: string[];
  simulatedQuote: string;
  evidenceIds: string[];
  evidence: SourceAnchor[];
  assumptionKeys: string[];
  limitation: string;
}

export type RegulatoryImpactClassification =
  | 'aligned'
  | 'additive'
  | 'overlap'
  | 'conflict'
  | 'needs_harmonization'
  | 'insufficient_evidence';

export interface StanceProbabilities {
  supportive: number;
  neutral: number;
  concerned: number;
  resistant: number;
}

export interface StakeholderStanceReason {
  id: string;
  effect: 'supports' | 'neutral' | 'raises_concern' | 'raises_objection';
  category:
    | 'rule_alignment'
    | 'rule_conflict'
    | 'rule_overlap'
    | 'additional_obligation'
    | 'monte_carlo_outcome'
    | 'evidence_gap';
  summary: string;
  focusAtomId: string | null;
  baselineAtomId: string | null;
  focusRule: string | null;
  baselineRule: string | null;
  patternId: string | null;
  confidence: number;
  evidenceIds: string[];
}

export interface RegulatoryRuleAtomView {
  id: string;
  documentId: string | null;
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
  evidenceIds: string[];
  evidence: SourceAnchor[];
  confidence: number;
  reviewStatus: 'approved' | 'needs_review' | 'unverified';
  source: 'baseline' | 'project_context' | 'focus_regulation' | 'project_overlay';
}

export interface RegulatoryConflictCandidateView {
  id: string;
  patternId:
    | 'obligation_vs_prohibition'
    | 'incompatible_obligations'
    | 'authority_overlap'
    | 'definition_inconsistency'
    | 'reporting_duplication_or_inconsistency'
    | 'deadline_incompatibility'
    | 'scope_overlap'
    | 'implementation_dependency_gap';
  classification: Exclude<RegulatoryImpactClassification, 'aligned' | 'additive'>;
  focusAtomIds: string[];
  baselineAtomIds: string[];
  stakeholderIds: string[];
  severity: number;
  confidence: number;
  rationale: string;
  deterministicSignals: string[];
  evidenceIds: string[];
  reviewStatus: 'machine_candidate' | 'needs_review' | 'approved' | 'rejected';
}

export interface StakeholderImpactView {
  stakeholderId: string;
  stakeholderName: string;
  profileId: string | null;
  simulationCoverage: 'modeled' | 'not_in_scenario';
  coverageStatus: 'covered' | 'partial' | 'unverified';
  classification: RegulatoryImpactClassification;
  affectedByFocusAtomIds: string[];
  relevantBaselineAtomIds: string[];
  conflictCandidateIds: string[];
  stance: 'supportive' | 'neutral' | 'concerned' | 'resistant' | 'not_modeled';
  stanceProbabilities: StanceProbabilities | null;
  modeledRisk: number | null;
  modeledReadiness: number | null;
  confidence: number;
  evidenceIds: string[];
  evidence: SourceAnchor[];
  assumptionKeys: string[];
  reasoningFactors: StakeholderStanceReason[];
  explanation: string[];
}

export interface RegulatoryImpactMapView {
  methodologyVersion: 'regusim-rule-impact/1.0';
  focusRuleAtomIds: string[];
  baselineRuleAtomIds: string[];
  atoms: RegulatoryRuleAtomView[];
  conflictCandidates: RegulatoryConflictCandidateView[];
  stakeholders: StakeholderImpactView[];
  links: Array<{
    id: string;
    sourceId: string;
    targetId: string;
    relation: 'affects' | 'overlaps_with' | 'conflicts_with' | 'requires_harmonization';
    candidateIds: string[];
    evidenceIds: string[];
  }>;
  limitations: string[];
}

export interface TraceEntry {
  id: string;
  simulationTime: string;
  stakeholderName: string;
  obligationLabel: string;
  fromState: ObligationState;
  toState: ObligationState;
  eventLabel: string;
  ruleId: string;
  ruleSetVersion: string;
  reasonCode: string;
  seed: number;
  sampledValue: number;
  transitionProbability: number;
  parameters: Record<string, number>;
  evidenceIds: string[];
  assumptionIds: string[];
}

export interface ObligationResult {
  stakeholderId: string;
  stakeholderName: string;
  obligationId: string;
  obligationLabel: string;
  obligationAction: string;
  stateDistribution: StateFrequency[];
  likelyState: ObligationState;
  likelyStateFrequency: number;
  delayedOrNonCompliantFrequency: number;
  medianDaysToCompliant: number | null;
  p10DaysToCompliant: number | null;
  p90DaysToCompliant: number | null;
  timeToCompliantObservedRunCount: number;
  timeToCompliantTotalRunCount: number;
  timeToCompliantPopulation: 'persisted_runs_reaching_compliant';
  timeToCompliantMethod: 'linear_interpolation_r7';
  evidenceIds: string[];
}

export interface BottleneckResult {
  id: string;
  label: string;
  scope: string;
  frequency: number;
  driverKeys: string[];
  evidenceIds: string[];
  assumptionIds: string[];
}

export interface ConfidenceInterval {
  metric: string;
  estimate: number;
  lower: number;
  upper: number;
  level: number;
}

export interface SimulationTimelineEvent {
  eventId: string;
  simulationDay: number;
  type: string;
  label: string;
  sourceStakeholderId: string | null;
  targetStakeholderIds: string[];
  targetObligationIds: string[];
  severity: Distribution;
  evidenceIds: string[];
}

export type SensitivityNotPerformedReason =
  | 'APPLICATION_LAYER_NOT_RUN'
  | 'NO_BASELINE_RUNS'
  | 'NO_VARIABLE_FACTORS'
  | 'BATCH_CANCELLED';

export interface SensitivityEffect {
  factorId: string;
  scope: {
    type: 'scenario_parameter' | 'stakeholder_attribute';
    id: string;
    key: string;
    label: string;
  };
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

export interface SensitivityAnalysis {
  method: 'one_at_a_time';
  metric: 'delayed_or_non_compliant_rate';
  performed: boolean;
  complete: boolean;
  cancelled: boolean;
  reason: SensitivityNotPerformedReason | null;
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
  effects: SensitivityEffect[];
  disclaimer: string;
}

export interface SimulationRunSummary {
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

export interface SimulationAssumption {
  id: string;
  scopeType: 'stakeholder' | 'relationship' | 'scenario' | 'rule' | 'event';
  scopeId: string;
  key: string;
  distribution: Distribution;
  provenance: {
    kind: Provenance;
    evidenceIds: string[];
    note?: string;
    confidence?: number;
  };
  status: 'active' | 'superseded' | 'rejected';
  source:
    | 'register_snapshot'
    | 'scenario_snapshot'
    | 'stakeholder_snapshot'
    | 'relationship_snapshot'
    | 'event_snapshot';
}

export interface SimulationResults {
  simulationId: string;
  scenarioVersion: number;
  runCount: number;
  runHash: string;
  generatedAt: string;
  disclaimer: string;
  metrics: ResultMetric[];
  overallStateDistribution: StateFrequency[];
  obligationResults: ObligationResult[];
  bottlenecks: BottleneckResult[];
  topDrivers: Driver[];
  timeline: SimulationTimelineEvent[];
  sensitivity: SensitivityAnalysis;
  confidenceIntervals: ConfidenceInterval[];
  runSummaries: SimulationRunSummary[];
  outliers: SimulationRunSummary[];
  traceRunCount: number;
  traceEndpointTemplate: string;
  assumptions: SimulationAssumption[];
  manifest: SimulationManifest;
  reactions: EntityReaction[];
  impactMap: RegulatoryImpactMapView;
  traces: TraceEntry[];
  limitations: string[];
}

export type ClaimCategory =
  | 'FACT'
  | 'ANALYST_ASSUMPTION'
  | 'TEMPLATE_DEFAULT'
  | 'DERIVED'
  | 'SIMULATED'
  | 'LLM_NARRATIVE';

export interface ReportClaim {
  id: string;
  category: ClaimCategory;
  text: string;
  evidenceIds: string[];
  assumptionKeys: string[];
}

export interface ReportSection {
  id: string;
  title: string;
  status: 'ready' | 'needs_review';
  narrative: string;
  claims: ReportClaim[];
}

export interface RiaReport {
  id: string;
  simulationId: string;
  title: string;
  version: number;
  schemaVersion: 'regusim-ria/1.0';
  generatedAt: string;
  markdown: string;
  narrativeProvider: 'ollama' | 'deterministic-fallback';
  modelManifest: { provider: string; model: string; version: string } | null;
  promptManifest: { id: string; version: string };
  evidenceIndex: SourceAnchor[];
  limitations: string[];
  sections: ReportSection[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  evidenceIds: string[];
  evidence: SourceAnchor[];
  traceReferences: ChatTraceReference[];
  synthetic: boolean;
  limitation?: string;
  modelManifest: { provider: string; model: string; version: string } | null;
}

export interface ChatTraceReference {
  traceId: string;
  runIndex: number;
  outlier: boolean;
  seed: number;
  stakeholderId: string;
  obligationId: string;
  before: ObligationState;
  after: ObligationState;
  eventId: string;
  eventType: string;
  simulationDay: number;
  ruleId: string;
  ruleSetVersion: string;
  reasonCode: string;
  sampledValue: number | null;
  transitionProbability: number;
  regulatoryEvidenceIds: string[];
  assumptionIds: string[];
}

export interface EntityChat {
  chatId: string | null;
  simulationId: string;
  stakeholderId: string;
  messages: ChatMessage[];
}

export interface GraphEvidence {
  documentId: string;
  passageId: string;
  documentTitle: string;
  locator: string;
  quote: string;
}

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  origin: GraphOrigin;
  reviewStatus: GraphReviewStatus;
  changeStatus: GraphChangeStatus;
  confidence: number;
  provenanceSourceType?: string;
  provenanceSourceId?: string;
  issuer?: string;
  jurisdiction?: string;
  version?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  rationale?: string;
  evidence: GraphEvidence[];
}

export interface GraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
  type: string;
  origin: GraphOrigin;
  reviewStatus: GraphReviewStatus;
  changeStatus: GraphChangeStatus;
  confidence: number;
  provenanceSourceType?: string;
  provenanceSourceId?: string;
  issuer?: string;
  jurisdiction?: string;
  version?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  rationale?: string;
  evidence: GraphEvidence[];
}

export interface SourceCompositionPart {
  label: string;
  version?: string;
  status: 'ready' | 'pending_review' | 'missing';
  documentCount: number;
  nodeCount: number;
  edgeCount: number;
  approvedItemIds: string[];
}

export interface SourceComposition {
  baseline: SourceCompositionPart;
  projectContext: SourceCompositionPart;
  focusRegulation: SourceCompositionPart;
  projectOverlay: SourceCompositionPart;
  snapshotReady: boolean;
  snapshotHash?: string;
}

export interface ProjectGraph {
  projectId: string;
  baselineBinding: BaselineBinding | null;
  generatedAt: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  composition: SourceComposition;
}

export interface GraphChangeOperation {
  id: string;
  changeStatus: Exclude<GraphChangeStatus, 'unchanged'>;
  elementType: 'node' | 'edge';
  elementId?: string;
  label: string;
  summary: string;
  evidence: GraphEvidence[];
}

export interface GraphChangeSet {
  id: string;
  projectId: string;
  documentId: string;
  title: string;
  summary: string;
  reviewStatus: GraphReviewStatus;
  reviewerNote?: string;
  createdAt: string;
  operations: GraphChangeOperation[];
}

export interface FocusRegulation {
  id: string;
  projectId: string;
  documentId: string;
  title: string;
  version?: string;
  effectiveDate?: string;
  status: 'processing' | 'ready' | 'needs_review' | 'failed';
  policyDeltaId?: string;
}

export interface PolicyDelta {
  id: string;
  projectId: string;
  focusRegulationId: string;
  title: string;
  summary: string;
  reviewStatus: GraphReviewStatus;
  reviewerNote?: string;
  createdAt: string;
  changes: GraphChangeOperation[];
  conflictCount: number;
  snapshotHash?: string;
}

export interface WorkspaceSnapshot {
  project: ProjectSummary;
  documents: DocumentRecord[];
  candidates: CompilerCandidate[];
  stakeholders: StakeholderCard[];
  relationships: Relationship[];
  obligations: ObligationRecord[];
  assignments: AssignmentRecord[];
  assumptions: AssumptionEntry[];
  evidenceSnapshot: EvidenceSnapshot | null;
  scenario: Scenario | null;
  jobs: ProcessingJob[];
  validation: ScenarioValidation | null;
  simulation: SimulationBatch | null;
  results: SimulationResults | null;
  report: RiaReport | null;
  auditEntries: AuditEntry[];
  baselineBinding: BaselineBinding | null;
}

export interface ExportArtifact {
  id: string;
  projectId: string;
  simulationId: string;
  reportId: string;
  format: 'markdown' | 'pdf';
  fileName: string;
  contentType: 'text/markdown; charset=utf-8' | 'application/pdf';
  downloadPath: string;
  sha256: string;
  sizeBytes: number;
  downloaded: boolean;
  createdAt: string;
}

export interface ProjectBackupArtifact {
  kind: 'project_backup';
  backupId: string;
  fileName: string;
  contentType: 'application/vnd.regusim.backup';
  downloadPath: string;
  sha256: string;
  sizeBytes: number;
  schemaVersion: string;
  includesSourceDocuments: boolean;
  projectId: string;
  downloaded: boolean;
  createdAt: string;
}

export interface DiagnosticArtifact {
  kind: 'diagnostic_bundle';
  diagnosticId: string;
  projectId: string | null;
  fileName: string;
  contentType: 'application/json; charset=utf-8';
  downloadPath: string;
  sha256: string;
  sizeBytes: number;
  includesDocumentContent: boolean;
  redactions?: string[];
  downloaded: boolean;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  occurredAt: string;
  action: string;
  objectType: string;
  objectId: string;
  summary: string;
  beforeHash?: string;
  afterHash?: string;
}
