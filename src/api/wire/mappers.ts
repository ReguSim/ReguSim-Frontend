import type {
  CandidatePatch,
  ChatMessage,
  AssignmentRecord,
  AssumptionEntry,
  BaselineBinding,
  CompilerCandidate,
  CreateProjectInput,
  DiagnosticArtifact,
  DocumentMetadataInput,
  DocumentRecord,
  EntityChat,
  ExportArtifact,
  FocusRegulation,
  GraphChangeOperation,
  GraphChangeSet,
  ObligationResult,
  PassageRecord,
  ProjectBackupArtifact,
  ProjectSummary,
  ProjectGraph,
  QuickSimulationPreparation,
  PolicyDelta,
  Relationship,
  RiaReport,
  RuntimeStatus,
  Scenario,
  ScenarioEvent,
  ScenarioValidation,
  SensitivityAnalysis,
  SimulationBatch,
  SimulationResults,
  SourceAnchor,
  StakeholderAttribute,
  StakeholderCard,
} from '../../domain/models';
import type {
  WireAssumptionDto,
  WireAuditEntryDto,
  WireBackupDto,
  WireBaselineBindingDto,
  WireChatDto,
  WireChatMessageDto,
  WireCompilerCandidateDto,
  WireCreateProjectDto,
  WireDiagnosticBundleDto,
  WireDocumentDto,
  WireEvidenceSnapshotDto,
  WireExportArtifactDto,
  WireFocusRegulationDto,
  WireGraphChangeOperationDto,
  WireGraphChangeSetDto,
  WireGraphEdgeDto,
  WireGraphNodeDto,
  WireGraphSourceProvenanceDto,
  WireJobDto,
  WirePassageDto,
  WirePolicyDeltaDto,
  WireProjectDto,
  WireProjectGraphDto,
  WireProjectSummaryDto,
  WireQuickSimulationPreparationDto,
  WireRelationshipDto,
  WireReportDto,
  WireReviewCandidateDto,
  WireRuntimeDto,
  WireScenarioDto,
  WireScenarioEventDto,
  WireScenarioValidationDto,
  WireSensitivityAnalysisDto,
  WireSimulationBatchDto,
  WireSimulationAssignmentResultDto,
  WireSimulationResultsDto,
  WireSimulationRunTraceDto,
  WireSourceAnchorDto,
  WireStakeholderDto,
  WireUpdateDocumentMetadataDto,
  WireUpsertScenarioDto,
  WireWorkspaceDto,
} from './contract-v1';
import type { EvidenceSnapshot, ProcessingJob, WorkspaceSnapshot } from '../../domain/models';
import {
  canonicalScenarioParameters,
  canonicalStakeholderFactors,
  withCanonicalStakeholderAttributes,
} from '../../domain/factorCatalog';

interface ProjectStats {
  documentCount: number;
  acceptedClauseCount: number;
  simulationCount: number;
}

const attributeLabels: Record<string, string> = {
  ...Object.fromEntries(canonicalStakeholderFactors),
  ...Object.fromEntries(canonicalScenarioParameters.map(({ key, label }) => [key, label])),
};

const eventLabels: Record<WireScenarioEventDto['type'], string> = {
  regulation_published: 'Ketentuan diumumkan',
  consultation_opened: 'Konsultasi dibuka',
  guidance_issued: 'Pedoman diterbitkan',
  deadline_approaching: 'Tenggat mendekat',
  effective_date_reached: 'Tanggal berlaku tercapai',
  enforcement_notice: 'Pemberitahuan pengawasan',
  sanction_applied: 'Konsekuensi diterapkan',
  budget_approved: 'Anggaran disetujui',
  vendor_ready: 'Vendor siap',
  vendor_delayed: 'Vendor terlambat',
  system_failure: 'Gangguan sistem',
  peer_adoption_signal: 'Sinyal adopsi sejawat',
  public_concern_signal: 'Sinyal perhatian publik',
  exemption_granted: 'Pengecualian diberikan',
  external_shock: 'Gangguan eksternal',
};

export function mapBaselineBindingDto(dto: WireBaselineBindingDto): BaselineBinding {
  const starterPackName = dto.packId === 'regusim-id-finance-baseline'
    ? 'ReguSim Indonesia Finance Starter Baseline'
    : dto.packId;
  return {
    packId: dto.packId,
    packName: dto.packName ?? starterPackName,
    versionId: dto.versionId ?? `${dto.packId}@${dto.version}`,
    version: dto.version,
    snapshotHash: dto.snapshotHash,
    boundAt: dto.boundAt,
    status: dto.status ?? 'ready',
    graphNodeCount: dto.graphNodeCount ?? 0,
    graphEdgeCount: dto.graphEdgeCount ?? 0,
    retrievalStatus: dto.retrievalStatus ?? 'ready',
    embeddingModelDigest: dto.embeddingModelDigest ?? undefined,
  };
}

export function mapQuickSimulationPreparationDto(
  dto: WireQuickSimulationPreparationDto,
): QuickSimulationPreparation {
  return structuredClone(dto);
}

function mapGraphEvidence(provenance: WireGraphSourceProvenanceDto[]) {
  return provenance.flatMap((entry) => {
    if (!entry.documentId || !entry.passageId) return [];
    const anchor = entry.sourceLocator;
    const locator = [
      anchor?.section,
      anchor?.page ? `hal. ${anchor.page}` : undefined,
      anchor ? `paragraf ${anchor.paragraph}` : undefined,
    ].filter(Boolean).join(' · ');
    return [{
      documentId: entry.documentId,
      passageId: entry.passageId,
      documentTitle: entry.issuer ?? entry.documentId,
      locator: locator || 'Lokasi sumber tidak tersedia',
      quote: anchor?.excerpt ?? 'Kutipan passage tidak tersedia.',
    }];
  });
}

export function mapProjectGraphDto(dto: WireProjectGraphDto): ProjectGraph {
  const mapElement = (element: WireGraphNodeDto | WireGraphEdgeDto) => {
    const provenance = element.provenance[0];
    const rationale = ['rationale', 'action', 'description', 'obligation']
      .map((key) => element.data[key])
      .find((value): value is string => typeof value === 'string');
    return {
    id: element.id,
    origin: element.origin,
    reviewStatus: provenance?.reviewStatus ?? 'unverified' as const,
    changeStatus: element.changeStatus ?? 'unchanged' as const,
    confidence: provenance?.confidence ?? 0,
    provenanceSourceType: provenance?.sourceType,
    provenanceSourceId: provenance?.sourceId,
    issuer: provenance?.issuer ?? undefined,
    jurisdiction: provenance?.jurisdiction ?? undefined,
    version: provenance?.version,
    effectiveFrom: provenance?.validFrom ?? provenance?.effectiveDate ?? undefined,
    effectiveTo: provenance?.validTo ?? undefined,
    rationale,
    evidence: mapGraphEvidence(element.provenance),
  };
  };
  const nodes = dto.nodes.map((node) => ({
    ...mapElement(node),
    type: node.kind,
    label: node.label,
  }));
  const edges = dto.edges.map((edge) => ({
    ...mapElement(edge),
    type: edge.type,
    sourceId: edge.sourceNodeId,
    targetId: edge.targetNodeId,
    label: typeof edge.data.label === 'string' ? edge.data.label : edge.type.replaceAll('_', ' '),
  }));
  const countNodes = (origin: ProjectGraph['nodes'][number]['origin']) =>
    nodes.filter((node) => node.origin === origin).length;
  const countEdges = (origin: ProjectGraph['edges'][number]['origin']) =>
    edges.filter((edge) => edge.origin === origin).length;
  const baselineBinding = {
    ...mapBaselineBindingDto(dto.baseline),
    graphNodeCount: countNodes('baseline'),
    graphEdgeCount: countEdges('baseline'),
  };
  return {
    projectId: dto.projectId,
    baselineBinding,
    generatedAt: dto.composedAt,
    nodes,
    edges,
    composition: {
      baseline: {
        label: baselineBinding.packName,
        version: baselineBinding.version,
        status: 'ready',
        documentCount: 0,
        nodeCount: countNodes('baseline'),
        edgeCount: countEdges('baseline'),
        approvedItemIds: [],
      },
      projectContext: {
        label: 'Project context',
        status: dto.pendingChangeSetCount > 0 ? 'pending_review' : 'ready',
        documentCount: 0,
        nodeCount: countNodes('project_context'),
        edgeCount: countEdges('project_context'),
        approvedItemIds: dto.approvedOverlayIds,
      },
      focusRegulation: {
        label: 'Focus regulation / policy delta',
        status: dto.pendingPolicyDeltaCount > 0
          ? 'pending_review'
          : dto.approvedPolicyDeltaIds.length > 0 ? 'ready' : 'missing',
        documentCount: 0,
        nodeCount: countNodes('focus_regulation'),
        edgeCount: countEdges('focus_regulation'),
        approvedItemIds: dto.approvedPolicyDeltaIds,
      },
      projectOverlay: {
        label: 'Project overlay',
        status: 'ready',
        documentCount: 0,
        nodeCount: countNodes('project_overlay'),
        edgeCount: countEdges('project_overlay'),
        approvedItemIds: dto.approvedOverlayIds,
      },
      snapshotReady: dto.approvedPolicyDeltaIds.length > 0 && dto.pendingPolicyDeltaCount === 0,
      snapshotHash: dto.snapshotHash,
    },
  };
}

function mapGraphChangeOperation(dto: WireGraphChangeOperationDto): GraphChangeOperation {
  const element = dto.after ?? dto.before;
  const operationProvenance = dto.provenance?.length
    ? dto.provenance
    : element?.provenance ?? [];
  const label = element && 'label' in element
    ? element.label
    : element?.type.replaceAll('_', ' ') ?? dto.elementId;
  return {
    id: dto.id,
    changeStatus: dto.changeStatus,
    elementType: dto.elementType,
    elementId: dto.elementId,
    label,
    summary: dto.diagnostic ?? `${dto.action} ${dto.elementType} terhadap baseline terikat`,
    evidence: mapGraphEvidence(operationProvenance),
  };
}

export function mapGraphChangeSetDto(dto: WireGraphChangeSetDto): GraphChangeSet {
  return {
    id: dto.id,
    projectId: dto.projectId,
    documentId: dto.documentId,
    title: `Usulan graph dari dokumen ${dto.documentId.slice(0, 8)}`,
    summary: `${dto.operations.length} operasi terhadap baseline ${dto.baseline.packId} v${dto.baseline.version}.`,
    reviewStatus: dto.reviewStatus,
    reviewerNote: dto.reviewerNote ?? undefined,
    createdAt: dto.createdAt,
    operations: dto.operations.map(mapGraphChangeOperation),
  };
}

export function mapFocusRegulationDto(dto: WireFocusRegulationDto): FocusRegulation {
  return {
    id: dto.id,
    projectId: dto.projectId,
    documentId: dto.documentId,
    title: `Regulasi fokus ${dto.documentId.slice(0, 8)}`,
    status: dto.status,
  };
}

export function mapPolicyDeltaDto(dto: WirePolicyDeltaDto): PolicyDelta {
  return {
    id: dto.id,
    projectId: dto.projectId,
    focusRegulationId: dto.focusRegulationId,
    title: `Policy delta ${dto.documentId.slice(0, 8)}`,
    summary: `${dto.operations.length} perubahan eksplisit terhadap baseline ${dto.baseline.packId} v${dto.baseline.version}.`,
    reviewStatus: dto.reviewStatus,
    reviewerNote: dto.reviewerNote ?? undefined,
    createdAt: dto.createdAt,
    changes: dto.operations.map(mapGraphChangeOperation),
    conflictCount: dto.operations.filter(
      ({ changeStatus }) => changeStatus === 'conflict' || changeStatus === 'unverified',
    ).length,
  };
}

export function mapProjectDto(dto: WireProjectDto, stats: ProjectStats): ProjectSummary {
  return {
    id: dto.id,
    name: dto.name,
    policyQuestion: dto.policyQuestion,
    classification: dto.classification,
    retentionDays: dto.retentionDays,
    status: dto.status,
    updatedAt: dto.updatedAt,
    baselineBinding: dto.baselineBinding ? mapBaselineBindingDto(dto.baselineBinding) : null,
    ...stats,
  };
}

export function mapRuntimeDto(dto: WireRuntimeDto): RuntimeStatus {
  return {
    api: dto.status === 'ready' ? 'ready' : dto.status === 'degraded' ? 'degraded' : 'offline',
    model: dto.model.status === 'ready' ? 'ready' : dto.model.status === 'degraded' ? 'loading' : 'missing',
    database: dto.database.status === 'ready' ? 'ready' : dto.database.status === 'degraded' ? 'migrating' : 'error',
    offline: dto.security.loopbackOnly && !dto.security.telemetryEnabled,
    appVersion: dto.apiVersion,
    schemaVersion: dto.apiContractVersion,
    modelLabel: dto.model.model ?? dto.model.provider,
  };
}

export function mapProjectSummaryDto(dto: WireProjectSummaryDto): ProjectSummary {
  return mapProjectDto(dto, {
    documentCount: dto.counts.documents,
    acceptedClauseCount: Math.max(0, dto.counts.obligations),
    simulationCount: dto.counts.simulations,
  });
}

export function toCreateProjectDto(input: CreateProjectInput): WireCreateProjectDto {
  return {
    ...input,
    description: '',
  };
}

export function mapSourceAnchorDto(dto: WireSourceAnchorDto, passageId: string): SourceAnchor {
  return {
    documentId: dto.documentId,
    passageId,
    page: dto.page ?? undefined,
    section: dto.section ?? undefined,
    paragraph: dto.paragraph,
    quote: dto.excerpt,
  };
}

export function mapPassageDto(dto: WirePassageDto): PassageRecord {
  return {
    ...mapSourceAnchorDto(dto.anchor, dto.id),
    hierarchy: dto.hierarchy,
    text: dto.text,
    ocrGenerated: false,
  };
}

export function mapDocumentDto(dto: WireDocumentDto): DocumentRecord {
  return {
    id: dto.id,
    fileName: dto.originalName,
    title: dto.title ?? dto.originalName,
    issuer: dto.issuer ?? 'Belum diisi',
    documentNumber: dto.number ?? undefined,
    documentType: deriveDocumentType(dto),
    status: dto.officialStatus,
    version: dto.version,
    language: dto.language,
    publicationDate: dto.publishedAt ?? undefined,
    effectiveDate: dto.effectiveAt ?? undefined,
    importedAt: dto.importedAt,
    sha256: dto.sha256,
    pageCount: dto.pageCount ?? undefined,
    passageCount: dto.passageCount,
    parserStatus: dto.status === 'processing' ? 'parsing' : dto.status,
    parserVersion: dto.parserVersion,
    warnings: dto.warnings,
    ocrGenerated: dto.ocrGenerated,
    role: dto.role ?? 'context',
    roleDeclared: dto.roleDeclared ?? Boolean(dto.role),
  };
}

export function toDocumentMetadataDto(input: DocumentMetadataInput): WireUpdateDocumentMetadataDto {
  return {
    title: input.title || null,
    issuer: input.issuer || null,
    number: input.documentNumber || null,
    officialStatus: input.status,
    version: input.version,
    language: input.language,
    publishedAt: input.publicationDate || null,
    effectiveAt: input.effectiveDate || null,
  };
}

export function mapCandidateDto(dto: WireCompilerCandidateDto): CompilerCandidate {
  return {
    id: dto.id,
    modality: dto.modality,
    actorName: dto.actorCandidate,
    action: dto.action,
    object: dto.object ?? undefined,
    trigger: dto.trigger ?? undefined,
    deadline: dto.deadline ?? undefined,
    frequency: dto.frequency ?? undefined,
    threshold: dto.threshold ?? undefined,
    exception: dto.exception ?? undefined,
    sanction: dto.sanctionOrConsequence ?? undefined,
    sector: dto.sector ?? undefined,
    confidence: dto.extractionConfidence,
    reviewStatus: dto.reviewStatus,
    provenance: dto.provenance.kind,
    evidence: [mapSourceAnchorDto(dto.sourceAnchor, dto.passageId)],
    validationIssues: dto.validationIssues,
  };
}

export function toCandidateReviewDto(
  patch: CandidatePatch,
  current: CompilerCandidate,
): WireReviewCandidateDto {
  const reviewStatus = patch.reviewStatus ?? current.reviewStatus;
  if (reviewStatus === 'pending') {
    throw new Error('Kandidat pending belum dapat dikirim sebagai keputusan review.');
  }
  return {
    reviewStatus: reviewStatus === 'rejected' ? 'rejected' : 'accepted',
    reviewerNote: reviewStatus === 'edited' ? 'Nilai diperbaiki oleh analis.' : null,
    actorCandidate: patch.actorName,
    action: patch.action,
    object: patch.object,
    trigger: patch.trigger,
    deadline: patch.deadline,
    frequency: patch.frequency,
    threshold: patch.threshold,
    exception: patch.exception,
    sanctionOrConsequence: patch.sanction,
    sector: patch.sector,
  };
}

export function toStakeholderUpsertDto(stakeholder: StakeholderCard) {
  return {
    name: stakeholder.name,
    aliases: stakeholder.aliases,
    type: stakeholder.type,
    sector: stakeholder.sector === 'Belum ditentukan' ? null : stakeholder.sector,
    jurisdiction: stakeholder.jurisdiction === 'Belum ditentukan' ? null : stakeholder.jurisdiction,
    roles: stakeholder.roles,
    attributes: stakeholder.attributes.map((attribute) => ({
      key: attribute.key,
      distribution: attribute.distribution,
      provenance: {
        kind: attribute.provenance === 'unknown' ? 'template' as const : attribute.provenance,
        evidenceIds: attribute.evidenceIds,
        note: attribute.note,
        confidence: attribute.provenance === 'unknown' ? 0 : attribute.confidence ?? undefined,
      },
    })),
    provenance: stakeholder.provenance,
  };
}

export function toRelationshipUpsertDto(relationship: Relationship) {
  return {
    sourceStakeholderId: relationship.sourceId,
    targetStakeholderId: relationship.targetId,
    type: relationship.type,
    strength: relationship.strength,
    bidirectional: relationship.bidirectional,
    provenance: {
      kind: relationship.provenance,
      evidenceIds: relationship.evidenceIds,
      confidence: relationship.confidence,
      note: relationship.rationale,
    },
  };
}

export function toAssumptionCreateDto(assumption: AssumptionEntry) {
  if (typeof assumption.value === 'string' || typeof assumption.value === 'number') {
    throw new Error('Kontrak backend memerlukan distribution untuk assumption.');
  }
  return {
    scopeType: assumption.scope,
    scopeId: assumption.objectId,
    key: assumption.label,
    distribution: assumption.value,
    provenance: {
      kind: assumption.provenance,
      evidenceIds: assumption.evidenceIds,
      note: assumption.rationale,
      confidence: assumption.confidence ?? undefined,
    },
    status: 'active' as const,
  };
}

export function toAssignmentUpdateDto(assignment: AssignmentRecord) {
  return {
    initialState: assignment.initialState,
    mandatoryPrerequisiteAssignmentIds: assignment.mandatoryPrerequisiteIds,
    exemptionConfirmed: assignment.exemptionConfirmed,
    provenance: {
      kind: assignment.provenance,
      evidenceIds: assignment.evidenceIds,
    },
  };
}

export function mapStakeholderDto(
  dto: WireStakeholderDto,
  obligationIds: string[] = [],
): StakeholderCard {
  const evidenceBearingAttributes = dto.attributes.filter(
    ({ provenance }) => provenance.evidenceIds.length > 0,
  ).length;
  return {
    id: dto.id,
    name: dto.name,
    aliases: dto.aliases,
    type: deriveStakeholderType(dto),
    sector: dto.sector ?? 'Belum ditentukan',
    jurisdiction: dto.jurisdiction ?? 'Belum ditentukan',
    roles: dto.roles,
    obligationIds,
    attributes: withCanonicalStakeholderAttributes(dto.attributes.map(
      ({ key, distribution, provenance }): StakeholderAttribute => ({
        key,
        label: attributeLabels[key] ?? key,
        distribution,
        provenance: provenance.kind,
        confidence: provenance.confidence ?? null,
        evidenceIds: provenance.evidenceIds,
        note: provenance.note,
      }),
    )),
    initialStance: 'unclear',
    evidenceCoverage:
      dto.attributes.length === 0 ? 0 : evidenceBearingAttributes / dto.attributes.length,
    provenance: dto.provenance,
    version: dto.version,
  };
}

export function mapRelationshipDto(dto: WireRelationshipDto): Relationship {
  return {
    id: dto.id,
    sourceId: dto.sourceStakeholderId,
    targetId: dto.targetStakeholderId,
    type: dto.type,
    strength: dto.strength,
    confidence: dto.provenance.confidence ?? 0,
    provenance: dto.provenance.kind,
    evidenceIds: dto.provenance.evidenceIds,
    rationale: dto.provenance.note,
    bidirectional: dto.bidirectional,
    version: dto.version,
  };
}

export function mapScenarioDto(dto: WireScenarioDto, selectedDocumentIds = dto.selectedDocumentIds): Scenario {
  return {
    id: dto.id,
    projectId: dto.projectId,
    name: dto.name,
    version: dto.version,
    status: dto.status,
    policyObjective: dto.policyObjective,
    startDate: dto.startDate,
    horizonDays: dto.horizonDays,
    runCount: dto.runCount,
    baseSeed: dto.randomSeed,
    ruleSetVersion: dto.ruleSetVersion,
    evidenceSnapshotVersion: dto.evidenceSnapshotVersion,
    selectedDocumentIds,
    selectedStakeholderIds: dto.stakeholderIds,
    selectedObligationIds: dto.obligationIds,
    assignmentIds: dto.assignmentIds,
    seedPolicy: 'fixed_sequence',
    parameters: dto.parameters.map(({ key, distribution, provenance }) => ({
      key: key as Scenario['parameters'][number]['key'],
      label: attributeLabels[key] ?? key,
      distribution,
      provenance: provenance.kind,
      note: provenance.note ?? '',
      evidenceIds: provenance.evidenceIds,
      confidence: provenance.confidence,
    })),
    events: dto.events.map((event) => mapScenarioEventDto(event, dto.startDate)),
    author: dto.author,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

export function toScenarioUpsertDto(scenario: Scenario): WireUpsertScenarioDto {
  return {
    name: scenario.name,
    policyObjective: scenario.policyObjective,
    startDate: scenario.startDate,
    horizonDays: scenario.horizonDays,
    selectedDocumentIds: scenario.selectedDocumentIds,
    stakeholderIds: scenario.selectedStakeholderIds,
    obligationIds: scenario.selectedObligationIds,
    assignmentIds: scenario.assignmentIds,
    parameters: scenario.parameters.map(
      ({ key, distribution, provenance, note, evidenceIds, confidence }) => ({
        key,
        distribution,
        provenance: { kind: provenance, evidenceIds: evidenceIds ?? [], note, confidence },
      }),
    ),
    events: scenario.events.map((event) => ({
      id: event.id,
      atDay: event.atDay,
      type: event.type,
      sourceStakeholderId: event.sourceStakeholderId ?? null,
      targetStakeholderIds: event.targetStakeholderIds,
      targetObligationIds: event.targetObligationIds,
      severity: event.severity,
      payload: event.payload,
      provenance: {
        kind: event.provenance,
        evidenceIds: event.evidenceIds ?? [],
        confidence: event.confidence,
        note: event.rationale,
      },
    })),
    ruleSetVersion: scenario.ruleSetVersion,
    randomSeed: scenario.baseSeed,
    runCount: scenario.runCount,
    author: scenario.author,
  };
}

export function mapWorkspaceDto(dto: WireWorkspaceDto): WorkspaceSnapshot {
  const latestScenario = [...dto.scenarios].sort((left, right) => right.version - left.version)[0];
  const evidenceSnapshot = dto.evidenceSnapshot
    ? mapEvidenceSnapshotDto(dto.evidenceSnapshot)
    : null;

  return {
    project: mapProjectDto(dto.project, {
      documentCount: dto.documents.length,
      acceptedClauseCount: dto.compilerCandidates.filter(
        ({ reviewStatus }) => reviewStatus === 'accepted',
      ).length,
      simulationCount: dto.jobs.filter(
        ({ type, status }) => type === 'simulation' && status === 'completed',
      ).length,
    }),
    documents: dto.documents.map(mapDocumentDto),
    candidates: dto.compilerCandidates.map(mapCandidateDto),
    stakeholders: dto.stakeholders.map((stakeholder) =>
      mapStakeholderDto(
        stakeholder,
        dto.assignments
          .filter(({ stakeholderId }) => stakeholderId === stakeholder.id)
          .map(({ obligationId }) => obligationId),
      ),
    ),
    relationships: dto.relationships.map(mapRelationshipDto),
    obligations: dto.obligations.map((obligation) => ({
      id: obligation.id,
      name: obligation.name,
      action: obligation.action,
      object: obligation.object ?? undefined,
      trigger: obligation.trigger ?? undefined,
      deadline: obligation.deadline ?? undefined,
      exception: obligation.exception ?? undefined,
      sanction: obligation.sanctionOrConsequence ?? undefined,
      provenance: obligation.provenance.kind,
      evidenceIds: obligation.provenance.evidenceIds,
      version: obligation.version,
    })),
    assignments: dto.assignments.map((assignment) => ({
      id: assignment.id,
      stakeholderId: assignment.stakeholderId,
      obligationId: assignment.obligationId,
      initialState: assignment.initialState,
      mandatoryPrerequisiteIds: assignment.mandatoryPrerequisiteAssignmentIds,
      exemptionConfirmed: assignment.exemptionConfirmed,
      provenance: assignment.provenance.kind,
      evidenceIds: assignment.provenance.evidenceIds,
    })),
    assumptions: dto.assumptions.filter(({ status }) => status === 'active').map(mapAssumptionDto),
    evidenceSnapshot,
    scenario: latestScenario
      ? mapScenarioDto(latestScenario)
      : null,
    jobs: dto.jobs.map(mapJobDto),
    validation: null,
    simulation: null,
    results: null,
    report: null,
    auditEntries: dto.auditEntries.map(mapAuditEntryDto),
    baselineBinding: dto.project.baselineBinding
      ? mapBaselineBindingDto(dto.project.baselineBinding)
      : null,
  };
}

export function mapJobDto(dto: WireJobDto): ProcessingJob {
  return {
    id: dto.id,
    kind: dto.type,
    status: dto.status,
    progress: dto.progress,
    currentPhase: dto.phase,
    createdAt: dto.createdAt,
    completedAt: dto.completedAt ?? undefined,
    errors: dto.errorMessage ? [dto.errorMessage] : [],
    warnings: [],
  };
}

function mapAssumptionDto(dto: WireAssumptionDto): WorkspaceSnapshot['assumptions'][number] {
  return {
    id: dto.id,
    scope: dto.scopeType === 'event' ? 'scenario' : dto.scopeType,
    objectId: dto.scopeId,
    label: dto.key,
    value: dto.distribution,
    provenance: dto.provenance.kind === 'analyst' ? 'analyst' : dto.provenance.kind === 'derived' ? 'derived' : 'template',
    rationale: dto.provenance.note ?? 'Rationale belum dicatat pada provenance backend.',
    evidenceIds: dto.provenance.evidenceIds,
    confidence: dto.provenance.confidence ?? null,
    owner: 'Belum dicatat',
    updatedAt: dto.updatedAt,
  };
}

function mapAuditEntryDto(dto: WireAuditEntryDto): WorkspaceSnapshot['auditEntries'][number] {
  const explicitSummary = dto.details.summary;
  return {
    id: dto.id,
    occurredAt: dto.createdAt,
    action: dto.action,
    objectType: dto.objectType,
    objectId: dto.objectId ?? dto.projectId,
    summary: typeof explicitSummary === 'string' ? explicitSummary : `${dto.action} tercatat pada ${dto.objectType}.`,
    beforeHash: dto.beforeHash ?? undefined,
    afterHash: dto.afterHash ?? undefined,
  };
}

export function mapScenarioValidationDto(dto: WireScenarioValidationDto): ScenarioValidation {
  return {
    valid: dto.valid,
    checkedAt: new Date().toISOString(),
    issues: [
      ...dto.errors.map((issue, index) => ({
        id: `error:${issue.code}:${index}`,
        severity: 'error' as const,
        scope: validationScope(issue.path),
        title: issue.code,
        detail: issue.message,
        targetPath: issue.path,
      })),
      ...dto.warnings.map((issue, index) => ({
        id: `warning:${issue.code}:${index}`,
        severity: 'warning' as const,
        scope: validationScope(issue.path),
        title: issue.code,
        detail: issue.message,
        targetPath: issue.path,
      })),
    ],
  };
}

export function mapSimulationBatchDto(dto: WireSimulationBatchDto): SimulationBatch {
  return {
    id: dto.id,
    scenarioId: dto.scenarioId,
    scenarioVersion: dto.scenarioVersion,
    status: dto.status,
    progress: dto.runCount === 0 ? 0 : dto.completedRuns / dto.runCount,
    completedRuns: dto.completedRuns,
    totalRuns: dto.runCount,
    startedAt: dto.createdAt,
    completedAt: dto.completedAt ?? undefined,
    runHash: undefined,
    currentPhase: simulationPhase(dto),
    manifest: {
      applicationVersion: dto.manifest.applicationVersion,
      schemaVersion: dto.manifest.compilerVersion,
      scenarioId: dto.manifest.scenarioId,
      scenarioVersion: dto.manifest.scenarioVersion,
      ruleSetVersion: dto.manifest.ruleSetVersion,
      evidenceSnapshotVersion: dto.manifest.evidenceSnapshotVersion,
      stakeholderModelVersion: dto.manifest.stakeholderModelVersion,
      documentHashes: dto.manifest.documentHashes,
      modelManifestId: dto.manifest.modelManifest ? `${dto.manifest.modelManifest.provider}:${dto.manifest.modelManifest.model}:${dto.manifest.modelManifest.version}` : 'none',
      embeddingManifestId: dto.manifest.embeddingManifest ? `${dto.manifest.embeddingManifest.provider}:${dto.manifest.embeddingManifest.model}:${dto.manifest.embeddingManifest.version}` : 'none',
      seedPolicy: 'fixed_sequence',
      baseSeed: dto.manifest.seedBase,
      locale: dto.manifest.locale,
      timezone: dto.manifest.timezone,
      sourceComposition: dto.manifest.sourceComposition
        ? {
            baseline: {
              packId: dto.manifest.sourceComposition.baseline.packId,
              version: dto.manifest.sourceComposition.baseline.version,
              snapshotHash: dto.manifest.sourceComposition.baseline.snapshotHash ?? 'hash-tidak-tersedia',
              boundAt: dto.manifest.sourceComposition.baseline.boundAt,
            },
            approvedOverlayIds: [...dto.manifest.sourceComposition.approvedOverlayIds],
            approvedPolicyDeltaIds: [...dto.manifest.sourceComposition.approvedPolicyDeltaIds],
            focusRegulationDocumentIds: [...dto.manifest.sourceComposition.focusRegulationDocumentIds],
            graphSnapshotHash: dto.manifest.sourceComposition.graphSnapshotHash,
          }
        : undefined,
    },
  };
}

export function mapSimulationResultsDto(
  batch: WireSimulationResultsDto,
  trace: WireSimulationRunTraceDto,
  workspace: WorkspaceSnapshot,
): SimulationResults {
  const aggregate = batch.aggregate;
  const impactMap = batch.impactMap ?? {
    methodologyVersion: 'regusim-rule-impact/1.0' as const,
    focusRuleAtomIds: [],
    baselineRuleAtomIds: [],
    atoms: [],
    conflictCandidates: [],
    stakeholders: [],
    links: [],
    limitations: ['Backend lokal belum menyediakan rules-driven impact map.'],
  };
  const states = Object.keys(stateLabels) as Array<keyof typeof stateLabels>;
  const overallStateDistribution = states
    .map((state) => ({
      state,
      frequency: batch.stateDistribution[state] ?? 0,
      count: Math.round((batch.stateDistribution[state] ?? 0) * aggregate.runCount * batch.obligations.length),
    }))
    .filter(({ frequency }) => frequency > 0);
  const delayedFrequency = batch.obligations.reduce((sum, item) => sum + item.delayedOrNonCompliantFrequency, 0) / Math.max(1, batch.obligations.length);
  const compliantFrequency = overallStateDistribution.find(({ state }) => state === 'compliant')?.frequency ?? 0;
  const medianValues = batch.obligations.map(({ medianDaysToCompliant }) => medianDaysToCompliant).filter((value): value is number => value !== null).sort((a, b) => a - b);
  const medianDays = medianValues.length > 0 ? medianValues[Math.floor(medianValues.length / 2)]! : null;
  const anchorsById = evidenceMap(workspace);
  const globalDrivers = batch.drivers.topDrivers.map((driver) => ({
    key: driver.key,
    label: humanizeKey(driver.key),
    direction: driver.meanContribution >= 0 ? 'pressure' as const : 'friction' as const,
    magnitude: Math.min(1, Math.abs(driver.meanContribution)),
    provenance: 'derived' as const,
  }));

  return {
    simulationId: batch.id,
    scenarioVersion: batch.scenarioVersion,
    runCount: aggregate.runCount,
    runHash: trace.manifestHash,
    generatedAt: batch.generatedAt,
    disclaimer: aggregate.disclaimer,
    metrics: [
      { id: 'delayed-frequency', label: 'Terlambat/tidak patuh', value: percent(delayedFrequency), detail: 'Rata-rata frekuensi per assignment.', tone: delayedFrequency > 0.3 ? 'warning' : 'neutral' },
      { id: 'compliant-frequency', label: 'Patuh pada akhir horizon', value: percent(compliantFrequency), detail: 'Frekuensi agregat state compliant.', tone: 'positive' },
      { id: 'median-days', label: 'Median menuju patuh', value: medianDays === null ? 'Tidak tersedia' : `${medianDays} hari`, detail: 'Hanya run yang mencapai state compliant.', tone: 'neutral' },
      { id: 'incomplete-runs', label: 'Run tidak lengkap', value: aggregate.incompleteRunCount.toLocaleString('id-ID'), detail: aggregate.converged === null ? 'Convergence check belum diterapkan.' : aggregate.converged ? 'Batch memenuhi convergence check.' : 'Batch belum konvergen.', tone: aggregate.incompleteRunCount > 0 ? 'danger' : 'neutral' },
    ],
    overallStateDistribution,
    obligationResults: batch.obligations.map((item) => ({
      stakeholderId: item.stakeholderId,
      stakeholderName: item.stakeholderName,
      obligationId: item.obligationId,
      obligationLabel: item.obligationName,
      obligationAction: item.obligationAction,
      stateDistribution: states.map((state) => ({ state, frequency: item.stateFrequencies[state] ?? 0, count: Math.round((item.stateFrequencies[state] ?? 0) * aggregate.runCount) })).filter(({ frequency }) => frequency > 0),
      likelyState: item.likelyState,
      likelyStateFrequency: item.likelyStateFrequency,
      delayedOrNonCompliantFrequency: item.delayedOrNonCompliantFrequency,
      ...mapTimeToCompliantDays(item.timeToCompliantDays),
      evidenceIds: item.evidenceIds,
    })),
    bottlenecks: batch.drivers.bottlenecks.map((item, index) => ({
      id: `bottleneck:${index}:${item.key}`,
      label: humanizeKey(item.key),
      scope: 'Agregat simulation batch',
      frequency: item.frequency,
      driverKeys: [item.key],
      evidenceIds: [],
      assumptionIds: [],
    })),
    topDrivers: globalDrivers,
    timeline: batch.timeline.map((event) => ({
      eventId: event.eventId,
      simulationDay: event.day,
      type: event.type,
      label: simulationEventLabel(event.type),
      sourceStakeholderId: event.sourceStakeholderId,
      targetStakeholderIds: event.targetStakeholderIds,
      targetObligationIds: event.targetObligationIds,
      severity: event.severity,
      evidenceIds: event.evidenceIds,
    })),
    sensitivity: mapSensitivityAnalysisDto(batch.drivers.sensitivity, workspace.stakeholders),
    confidenceIntervals: batch.obligations.flatMap((item) => states.map((state) => {
      const interval = item.stateIntervals[state];
      return interval ? { metric: `${item.assignmentId}:${state}`, estimate: interval.proportion, lower: interval.lower, upper: interval.upper, level: 0.95 } : null;
    }).filter((value): value is NonNullable<typeof value> => value !== null)),
    runSummaries: batch.traces.runs,
    outliers: batch.traces.outlierRuns,
    traceRunCount: batch.traces.availableRunCount,
    traceEndpointTemplate: batch.traces.traceEndpointTemplate,
    assumptions: batch.assumptions,
    manifest: mapSimulationBatchDto(batch).manifest!,
    reactions: batch.reactions.map((reaction) => ({
      ...reaction,
      evidence: reaction.evidenceIds.map((id) => anchorsById.get(id)).filter((anchor): anchor is SourceAnchor => Boolean(anchor)),
      assumptionKeys: batch.assumptions.filter(({ scopeType, scopeId }) => scopeType === 'stakeholder' && scopeId === reaction.stakeholderId).map(({ key }) => key),
    })),
    impactMap: {
      ...impactMap,
      atoms: impactMap.atoms.map(({ sourceAnchors, ...atom }) => ({
        ...atom,
        evidence: sourceAnchors.map((anchor, index) => ({
          documentId: anchor.documentId,
          passageId: atom.evidenceIds[index] ?? atom.evidenceIds[0] ?? `${atom.id}:evidence:${index}`,
          page: anchor.page ?? undefined,
          section: anchor.section ?? undefined,
          paragraph: anchor.paragraph,
          quote: anchor.excerpt,
        })),
      })),
      conflictCandidates: impactMap.conflictCandidates.map((candidate) => ({
        ...candidate,
      })),
      stakeholders: impactMap.stakeholders.map((assessment) => {
        const atomEvidence = impactMap.atoms
          .filter((atom) =>
            [...assessment.affectedByFocusAtomIds, ...assessment.relevantBaselineAtomIds].includes(
              atom.id,
            ),
          )
          .flatMap((atom) =>
            atom.sourceAnchors.map((anchor, index) => ({
              documentId: anchor.documentId,
              passageId:
                atom.evidenceIds[index] ?? atom.evidenceIds[0] ?? `${atom.id}:evidence:${index}`,
              page: anchor.page ?? undefined,
              section: anchor.section ?? undefined,
              paragraph: anchor.paragraph,
              quote: anchor.excerpt,
            })),
          );
        const evidence = assessment.evidenceIds
          .map((id) => anchorsById.get(id))
          .filter((anchor): anchor is SourceAnchor => Boolean(anchor));
        return {
          ...assessment,
          evidence: [...new Map([...atomEvidence, ...evidence].map((anchor) => [anchor.passageId, anchor])).values()],
        };
      }),
      links: impactMap.links.map((link) => ({ ...link })),
    },
    traces: trace.transitions.map((transition) => ({
      id: transition.id,
      simulationTime: addDays(workspace.scenario?.startDate ?? '1970-01-01', transition.simulationDay),
      stakeholderName: workspace.stakeholders.find(({ id }) => id === transition.stakeholderId)?.name ?? transition.stakeholderId,
      obligationLabel: workspace.obligations.find(({ id }) => id === transition.obligationId)?.name ?? transition.obligationId,
      fromState: transition.before,
      toState: transition.after,
      eventLabel: eventLabels[transition.eventType],
      ruleId: transition.ruleId,
      ruleSetVersion: transition.ruleSetVersion,
      reasonCode: transition.reasonCode,
      seed: transition.seed,
      sampledValue: transition.sampledValue ?? 0,
      transitionProbability: transition.transitionProbability,
      parameters: { ...transition.factors },
      evidenceIds: transition.evidenceIds,
      assumptionIds: transition.assumptionIds,
    })),
    limitations: [...new Set([
      ...batch.limitations,
      ...(trace.truncatedReason ? [`Trace run ${trace.runIndex} dipotong: ${trace.truncatedReason}`] : []),
    ])],
  };
}

export function mapTimeToCompliantDays(
  timing: WireSimulationAssignmentResultDto['timeToCompliantDays'],
): Pick<
  ObligationResult,
  | 'medianDaysToCompliant'
  | 'p10DaysToCompliant'
  | 'p90DaysToCompliant'
  | 'timeToCompliantObservedRunCount'
  | 'timeToCompliantTotalRunCount'
  | 'timeToCompliantPopulation'
  | 'timeToCompliantMethod'
> {
  return {
    medianDaysToCompliant: timing.p50,
    p10DaysToCompliant: timing.p10,
    p90DaysToCompliant: timing.p90,
    timeToCompliantObservedRunCount: timing.observedRunCount,
    timeToCompliantTotalRunCount: timing.totalRunCount,
    timeToCompliantPopulation: timing.population,
    timeToCompliantMethod: timing.method,
  };
}

export function mapSensitivityAnalysisDto(
  dto: WireSensitivityAnalysisDto,
  stakeholders: Array<Pick<StakeholderCard, 'id' | 'name'>>,
): SensitivityAnalysis {
  return {
    ...dto,
    effects: dto.effects.map((effect) => {
      const scope = effect.scope.type === 'scenario_parameter'
        ? {
            type: effect.scope.type,
            id: effect.scope.scenarioId,
            key: effect.scope.key,
            label: `Parameter skenario · ${humanizeKey(effect.scope.key)}`,
          }
        : stakeholderSensitivityScope(effect.scope, stakeholders);
      return { ...effect, scope };
    }),
  };
}

function stakeholderSensitivityScope(
  scope: Extract<WireSensitivityAnalysisDto['effects'][number]['scope'], { type: 'stakeholder_attribute' }>,
  stakeholders: Array<Pick<StakeholderCard, 'id' | 'name'>>,
) {
  return {
    type: scope.type,
    id: scope.stakeholderId,
    key: scope.key,
    label: `${stakeholders.find(({ id }) => id === scope.stakeholderId)?.name ?? scope.stakeholderId} · ${attributeLabels[scope.key] ?? humanizeKey(scope.key)}`,
  };
}

export function mapReportDto(dto: WireReportDto): RiaReport {
  const claims = new Map(dto.structured.claims.map((claim) => [claim.id, claim]));
  return {
    id: dto.id,
    simulationId: dto.simulationBatchId,
    title: dto.structured.title,
    version: 1,
    schemaVersion: dto.structured.version,
    generatedAt: dto.createdAt,
    markdown: dto.markdown,
    narrativeProvider: dto.narrativeProvider,
    modelManifest: dto.modelManifest,
    promptManifest: dto.promptManifest,
    evidenceIndex: dto.structured.evidenceIndex.map((entry) => ({
      documentId: entry.documentId,
      passageId: entry.id,
      page: entry.page ?? undefined,
      section: entry.section ?? undefined,
      paragraph: entry.paragraph ?? undefined,
      quote: entry.excerpt,
    })),
    limitations: dto.structured.limitations,
    sections: dto.structured.sections.map((section) => ({
      id: section.id,
      title: section.title,
      narrative: section.narrative,
      status: 'needs_review',
      claims: section.claimIds.flatMap((claimId) => {
        const claim = claims.get(claimId);
        return claim ? [{ ...claim }] : [];
      }),
    })),
  };
}

export function mapChatDto(dto: WireChatDto): EntityChat {
  return {
    chatId: dto.chatId,
    simulationId: dto.simulationBatchId,
    stakeholderId: dto.stakeholderId,
    messages: dto.messages.map(mapChatMessageDto),
  };
}

export function mapChatMessageDto(dto: WireChatMessageDto): ChatMessage {
  return {
    id: dto.id,
    role: dto.role,
    content: dto.content,
    createdAt: dto.createdAt,
    evidenceIds: dto.evidenceIds,
    evidence: dto.evidenceAnchors.map(({ passageId, documentTitle, sourceAnchor }) => ({
      ...mapSourceAnchorDto(sourceAnchor, passageId),
      documentTitle,
    })),
    traceReferences: dto.traceReferences.map((reference) => ({ ...reference })),
    synthetic: dto.role === 'assistant',
    limitation: dto.limitation ?? undefined,
    modelManifest: dto.modelManifest,
  };
}

export function mapExportArtifactDto(dto: WireExportArtifactDto): ExportArtifact {
  return {
    id: dto.id,
    projectId: dto.projectId,
    simulationId: dto.simulationBatchId,
    reportId: dto.reportId,
    format: dto.kind,
    fileName: dto.filename,
    contentType: dto.contentType,
    downloadPath: dto.downloadPath,
    sha256: dto.sha256,
    sizeBytes: dto.sizeBytes,
    downloaded: false,
    createdAt: dto.createdAt,
  };
}

export function mapBackupDto(dto: WireBackupDto): ProjectBackupArtifact {
  return {
    kind: 'project_backup',
    backupId: dto.id,
    fileName: dto.filename,
    contentType: dto.contentType,
    downloadPath: dto.downloadPath,
    sha256: dto.sha256,
    sizeBytes: dto.sizeBytes,
    schemaVersion: String(dto.schemaVersion),
    includesSourceDocuments: dto.includesSourceDocuments,
    projectId: dto.projectId,
    downloaded: false,
    createdAt: dto.createdAt,
  };
}

export function mapDiagnosticDto(dto: WireDiagnosticBundleDto): DiagnosticArtifact {
  return {
    kind: 'diagnostic_bundle',
    diagnosticId: dto.id,
    projectId: dto.projectId,
    fileName: dto.filename,
    contentType: dto.contentType,
    downloadPath: dto.downloadPath,
    sha256: dto.sha256,
    sizeBytes: dto.sizeBytes,
    includesDocumentContent: dto.rawContentIncluded,
    redactions: dto.redactions,
    downloaded: false,
    createdAt: dto.createdAt,
  };
}

function validationScope(path: string): ScenarioValidation['issues'][number]['scope'] {
  if (path.includes('document')) return 'document';
  if (path.includes('stakeholder') || path.includes('assignment')) return 'stakeholder';
  if (path.includes('rule')) return 'rule';
  if (path.includes('compiler') || path.includes('evidence')) return 'compiler';
  return 'scenario';
}

function simulationPhase(dto: WireSimulationBatchDto): string {
  if (dto.status === 'queued') return 'Menunggu worker simulation';
  if (dto.status === 'running') return `Menjalankan Monte Carlo · ${dto.completedRuns}/${dto.runCount}`;
  if (dto.status === 'completed') return 'Aggregate dan manifest tersimpan';
  if (dto.status === 'cancelled') return 'Dibatalkan pada checkpoint konsisten';
  return 'Simulation batch gagal';
}

const stateLabels = {
  not_assessed: 'Belum dinilai', assessing: 'Sedang menilai', clarification_requested: 'Meminta klarifikasi', preparing: 'Menyiapkan implementasi', compliant: 'Patuh', partially_compliant: 'Patuh sebagian', delayed: 'Terlambat', objecting: 'Mengajukan keberatan', non_compliant: 'Tidak patuh', exempt: 'Dikecualikan',
} as const;

function evidenceMap(workspace: WorkspaceSnapshot): Map<string, SourceAnchor> {
  return new Map(workspace.candidates.flatMap(({ evidence }) => evidence).map((anchor) => [anchor.passageId, anchor]));
}

function percent(value: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 0 }).format(value);
}

function humanizeKey(value: string): string {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toLocaleUpperCase('id-ID'));
}

function simulationEventLabel(value: string): string {
  return value in eventLabels
    ? eventLabels[value as keyof typeof eventLabels]
    : humanizeKey(value);
}

export function mapEvidenceSnapshotDto(dto: WireEvidenceSnapshotDto): EvidenceSnapshot {
  return {
    id: `${dto.projectId}:${dto.version}`,
    version: dto.version,
    status: dto.valid ? 'frozen' : 'draft',
    documentHashes: dto.documentHashes,
    acceptedCandidateIds: dto.acceptedCandidateIds,
    stakeholderModelVersion: dto.stakeholderModelVersion,
    createdAt: dto.createdAt,
    frozenAt: dto.valid ? dto.createdAt : undefined,
  };
}

function mapScenarioEventDto(dto: WireScenarioEventDto, startDate: string): ScenarioEvent {
  return {
    id: dto.id,
    type: dto.type,
    date: addDays(startDate, dto.atDay),
    label: eventLabels[dto.type],
    provenance: dto.provenance.kind,
    evidenceIds: dto.provenance.evidenceIds,
    confidence: dto.provenance.confidence,
    rationale: dto.provenance.note,
    sourceStakeholderId: dto.sourceStakeholderId ?? undefined,
    targetStakeholderIds: dto.targetStakeholderIds,
    targetObligationIds: dto.targetObligationIds,
    parentEventId: dto.parentEventId ?? undefined,
    atDay: dto.atDay,
    severity: dto.severity,
    payload: dto.payload,
    hop: dto.hop,
  };
}

function deriveDocumentType(dto: WireDocumentDto): DocumentRecord['documentType'] {
  if (dto.officialStatus === 'draft') return 'draft_regulation';
  if (dto.officialStatus === 'official') return 'regulation';
  return dto.kind === 'md' ? 'study' : 'supporting';
}

function deriveStakeholderType(dto: WireStakeholderDto): StakeholderCard['type'] {
  if (dto.roles.includes('regulator') || dto.roles.includes('supervisor')) return 'institution';
  if (dto.roles.includes('dependency_provider')) return 'vendor';
  if (dto.roles.includes('affected_group')) return 'public_group';
  return 'industry';
}

function addDays(startDate: string, day: number): string {
  const date = new Date(`${startDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + day);
  return date.toISOString().slice(0, 10);
}
