import type {
  CandidatePatch,
  ChatMessage,
  AssignmentRecord,
  AssumptionEntry,
  CompilerCandidate,
  CreateProjectInput,
  DiagnosticArtifact,
  DocumentMetadataInput,
  DocumentRecord,
  EntityChat,
  ExportArtifact,
  PassageRecord,
  ProjectBackupArtifact,
  ProjectSummary,
  Relationship,
  RiaReport,
  RuntimeStatus,
  Scenario,
  ScenarioEvent,
  ScenarioValidation,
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
  WireChatDto,
  WireChatMessageDto,
  WireCompilerCandidateDto,
  WireCreateProjectDto,
  WireDiagnosticBundleDto,
  WireDocumentDto,
  WireEvidenceSnapshotDto,
  WireExportArtifactDto,
  WireJobDto,
  WirePassageDto,
  WireProjectDto,
  WireProjectSummaryDto,
  WireRelationshipDto,
  WireReportDto,
  WireReviewCandidateDto,
  WireRuntimeDto,
  WireScenarioDto,
  WireScenarioEventDto,
  WireScenarioValidationDto,
  WireSimulationBatchDto,
  WireSimulationRunTraceDto,
  WireSourceAnchorDto,
  WireStakeholderDto,
  WireUpdateDocumentMetadataDto,
  WireUpsertScenarioDto,
  WireWorkspaceDto,
} from './contract-v1';
import type { EvidenceSnapshot, ProcessingJob, WorkspaceSnapshot } from '../../domain/models';

interface ProjectStats {
  documentCount: number;
  acceptedClauseCount: number;
  simulationCount: number;
}

const attributeLabels: Record<string, string> = {
  technology_capacity: 'Kapasitas teknologi',
  people_capacity: 'Kapasitas SDM',
  process_maturity: 'Kematangan proses',
  budget_capacity: 'Kapasitas anggaran',
  data_readiness: 'Kesiapan data',
  compliance_cost: 'Beban kepatuhan',
  influence: 'Pengaruh implementasi',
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

export function mapProjectDto(dto: WireProjectDto, stats: ProjectStats): ProjectSummary {
  return {
    id: dto.id,
    name: dto.name,
    policyQuestion: dto.policyQuestion,
    classification: dto.classification,
    retentionDays: dto.retentionDays,
    status: dto.status,
    updatedAt: dto.updatedAt,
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
    attributes: stakeholder.attributes.flatMap((attribute) => attribute.distribution ? [{
      key: attribute.key,
      distribution: attribute.distribution,
      provenance: {
        kind: attribute.provenance === 'unknown' ? 'analyst' as const : attribute.provenance,
        evidenceIds: attribute.evidenceIds,
        note: attribute.note,
        confidence: attribute.confidence ?? undefined,
      },
    }] : []),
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
    attributes: dto.attributes.map(
      ({ key, distribution, provenance }): StakeholderAttribute => ({
        key,
        label: attributeLabels[key] ?? key,
        distribution,
        provenance: provenance.kind,
        confidence: provenance.confidence ?? null,
        evidenceIds: provenance.evidenceIds,
        note: provenance.note,
      }),
    ),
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
      stakeholderModelVersion: Number.parseInt(dto.manifest.stakeholderModelVersion, 10) || 1,
      documentHashes: dto.manifest.documentHashes,
      modelManifestId: dto.manifest.modelManifest ? `${dto.manifest.modelManifest.provider}:${dto.manifest.modelManifest.model}:${dto.manifest.modelManifest.version}` : 'none',
      embeddingManifestId: dto.manifest.embeddingManifest ? `${dto.manifest.embeddingManifest.provider}:${dto.manifest.embeddingManifest.model}:${dto.manifest.embeddingManifest.version}` : 'none',
      seedPolicy: 'fixed_sequence',
      baseSeed: dto.manifest.seedBase,
      locale: dto.manifest.locale,
      timezone: dto.manifest.timezone,
    },
  };
}

export function mapSimulationResultsDto(
  batch: WireSimulationBatchDto,
  trace: WireSimulationRunTraceDto,
  workspace: WorkspaceSnapshot,
): SimulationResults {
  if (!batch.aggregate) throw new Error('Simulation aggregate belum tersedia.');
  const aggregate = batch.aggregate;
  const states = Object.keys(stateLabels) as Array<keyof typeof stateLabels>;
  const assignmentCount = Math.max(1, aggregate.assignments.length);
  const overallStateDistribution = states
    .map((state) => {
      const frequency = aggregate.assignments.reduce((sum, item) => sum + (item.stateFrequencies[state] ?? 0), 0) / assignmentCount;
      return { state, frequency, count: Math.round(frequency * aggregate.runCount * aggregate.assignments.length) };
    })
    .filter(({ frequency }) => frequency > 0);
  const delayedFrequency = aggregate.assignments.reduce((sum, item) => sum + item.delayedOrNonCompliantFrequency, 0) / assignmentCount;
  const compliantFrequency = overallStateDistribution.find(({ state }) => state === 'compliant')?.frequency ?? 0;
  const medianValues = aggregate.assignments.map(({ medianDaysToCompliant }) => medianDaysToCompliant).filter((value): value is number => value !== null).sort((a, b) => a - b);
  const medianDays = medianValues.length > 0 ? medianValues[Math.floor(medianValues.length / 2)]! : null;
  const anchorsById = evidenceMap(workspace);
  const globalDrivers = aggregate.topDrivers.map((driver) => ({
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
    generatedAt: aggregate.generatedAt,
    disclaimer: aggregate.disclaimer,
    metrics: [
      { id: 'delayed-frequency', label: 'Terlambat/tidak patuh', value: percent(delayedFrequency), detail: 'Rata-rata frekuensi per assignment.', tone: delayedFrequency > 0.3 ? 'warning' : 'neutral' },
      { id: 'compliant-frequency', label: 'Patuh pada akhir horizon', value: percent(compliantFrequency), detail: 'Frekuensi agregat state compliant.', tone: 'positive' },
      { id: 'median-days', label: 'Median menuju patuh', value: medianDays === null ? 'Tidak tersedia' : `${medianDays} hari`, detail: 'Hanya run yang mencapai state compliant.', tone: 'neutral' },
      { id: 'incomplete-runs', label: 'Run tidak lengkap', value: aggregate.incompleteRunCount.toLocaleString('id-ID'), detail: aggregate.converged === null ? 'Convergence check belum diterapkan.' : aggregate.converged ? 'Batch memenuhi convergence check.' : 'Batch belum konvergen.', tone: aggregate.incompleteRunCount > 0 ? 'danger' : 'neutral' },
    ],
    overallStateDistribution,
    obligationResults: aggregate.assignments.map((item) => ({
      stakeholderId: item.stakeholderId,
      stakeholderName: workspace.stakeholders.find(({ id }) => id === item.stakeholderId)?.name ?? item.stakeholderId,
      obligationId: item.obligationId,
      obligationLabel: workspace.obligations.find(({ id }) => id === item.obligationId)?.name ?? item.obligationId,
      stateDistribution: states.map((state) => ({ state, frequency: item.stateFrequencies[state] ?? 0, count: Math.round((item.stateFrequencies[state] ?? 0) * aggregate.runCount) })).filter(({ frequency }) => frequency > 0),
      medianDaysToCompliant: item.medianDaysToCompliant,
      p10DaysToCompliant: null,
      p90DaysToCompliant: null,
    })),
    bottlenecks: aggregate.bottlenecks.map((item, index) => ({
      id: `bottleneck:${index}:${item.key}`,
      label: humanizeKey(item.key),
      scope: 'Agregat simulation batch',
      frequency: item.frequency,
      driverKeys: [item.key],
      evidenceIds: [],
      assumptionIds: [],
    })),
    timeline: [],
    confidenceIntervals: aggregate.assignments.flatMap((item) => states.map((state) => {
      const interval = item.stateIntervals[state];
      return interval ? { metric: `${item.assignmentId}:${state}`, estimate: interval.proportion, lower: interval.lower, upper: interval.upper, level: 0.95 } : null;
    }).filter((value): value is NonNullable<typeof value> => value !== null)),
    outliers: aggregate.outlierRunIndices.map((runIndex) => ({ runIndex, seed: aggregate.seedBase + runIndex, summary: 'Run ditandai sebagai outlier oleh aggregate engine.', finalDelayedCount: 0 })),
    assumptions: workspace.assumptions,
    manifest: mapSimulationBatchDto(batch).manifest!,
    reactions: workspace.stakeholders.flatMap((stakeholder) => {
      const assignments = aggregate.assignments.filter(({ stakeholderId }) => stakeholderId === stakeholder.id);
      if (assignments.length === 0) return [];
      const stateDistribution = states.map((state) => {
        const frequency = assignments.reduce((sum, item) => sum + (item.stateFrequencies[state] ?? 0), 0) / assignments.length;
        return { state, frequency, count: Math.round(frequency * aggregate.runCount * assignments.length) };
      }).filter(({ frequency }) => frequency > 0);
      const dominant = [...stateDistribution].sort((left, right) => right.frequency - left.frequency)[0];
      const evidenceIds = workspace.obligations.filter(({ id }) => assignments.some(({ obligationId }) => obligationId === id)).flatMap(({ evidenceIds }) => evidenceIds);
      return [{
        stakeholderId: stakeholder.id,
        stakeholderName: stakeholder.name,
        stance: 'unclear' as const,
        likelyAction: dominant ? `State akhir dominan: ${stateLabels[dominant.state]} pada ${percent(dominant.frequency)} run.` : 'Tidak ada state aggregate.',
        confidence: dominant?.frequency ?? 0,
        evidenceCoverage: stakeholder.evidenceCoverage,
        stateDistribution,
        topDrivers: globalDrivers,
        concerns: aggregate.bottlenecks.slice(0, 3).map(({ key }) => humanizeKey(key)),
        dependencyNames: workspace.relationships.filter(({ sourceId, targetId }) => sourceId === stakeholder.id || targetId === stakeholder.id).map((relationship) => workspace.stakeholders.find(({ id }) => id === (relationship.sourceId === stakeholder.id ? relationship.targetId : relationship.sourceId))?.name).filter((name): name is string => Boolean(name)),
        evidence: evidenceIds.map((id) => anchorsById.get(id)).filter((anchor): anchor is SourceAnchor => Boolean(anchor)),
        assumptions: workspace.assumptions.filter(({ objectId }) => objectId === stakeholder.id).map(({ label }) => label),
      }];
    }),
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
    limitations: [
      'Frekuensi simulasi bukan probabilitas dunia nyata atau prediksi kausal.',
      'Stakeholder stance tidak dihitung oleh deterministic engine dan ditampilkan sebagai unclear.',
      ...(aggregate.incompleteRunCount > 0 ? [`${aggregate.incompleteRunCount} run tidak lengkap.`] : []),
      ...(trace.truncatedReason ? [`Trace dipotong: ${trace.truncatedReason}`] : []),
    ],
  };
}

export function mapReportDto(dto: WireReportDto): RiaReport {
  const structuredSections = Array.isArray(dto.structured.sections) ? dto.structured.sections : [];
  const sections = structuredSections.flatMap((raw, sectionIndex) => {
    if (!isRecord(raw)) return [];
    const claims = Array.isArray(raw.claims) ? raw.claims.flatMap((claim, claimIndex) => mapReportClaim(claim, sectionIndex, claimIndex)) : [];
    return [{ id: typeof raw.id === 'string' ? raw.id : `section-${sectionIndex}`, title: typeof raw.title === 'string' ? raw.title : `Bagian ${sectionIndex + 1}`, status: raw.status === 'ready' ? 'ready' as const : 'needs_review' as const, claims }];
  });
  return {
    id: dto.id,
    simulationId: dto.simulationBatchId,
    title: typeof dto.structured.title === 'string' ? dto.structured.title : 'Draft Regulatory Impact Analysis',
    version: typeof dto.structured.version === 'number' ? dto.structured.version : 1,
    generatedAt: dto.createdAt,
    sections: sections.length > 0 ? sections : [{ id: 'generated-markdown', title: 'Draft naratif', status: 'needs_review', claims: [{ id: 'generated-markdown-claim', category: 'LLM_NARRATIVE', text: dto.markdown, evidenceIds: [] }] }],
  };
}

export function mapChatDto(dto: WireChatDto, workspace: WorkspaceSnapshot): EntityChat {
  return {
    simulationId: dto.simulationBatchId,
    stakeholderId: dto.stakeholderId,
    messages: dto.messages.map((message) => mapChatMessageDto(message, workspace)),
  };
}

export function mapChatMessageDto(dto: WireChatMessageDto, workspace: WorkspaceSnapshot): ChatMessage {
  const anchors = evidenceMap(workspace);
  return {
    id: dto.id,
    role: dto.role,
    content: dto.content,
    createdAt: dto.createdAt,
    evidence: dto.evidenceIds.map((id) => anchors.get(id)).filter((anchor): anchor is SourceAnchor => Boolean(anchor)),
    synthetic: dto.role === 'assistant',
    limitation: dto.limitation ?? undefined,
  };
}

export function mapExportArtifactDto(dto: WireExportArtifactDto): ExportArtifact {
  return { format: dto.kind, fileName: dto.filename, path: null, sha256: dto.sha256, createdAt: dto.createdAt };
}

export function mapBackupDto(dto: WireBackupDto): ProjectBackupArtifact {
  return { kind: 'project_backup', backupId: dto.id, fileName: dto.filename, path: null, sha256: dto.sha256, schemaVersion: String(dto.schemaVersion), projectId: dto.projectId, createdAt: dto.createdAt };
}

export function mapDiagnosticDto(dto: WireDiagnosticBundleDto): DiagnosticArtifact {
  return { kind: 'diagnostic_bundle', fileName: dto.filename, path: null, sha256: dto.sha256, includesDocumentContent: dto.rawContentIncluded, redactions: dto.redactions, createdAt: dto.createdAt };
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mapReportClaim(value: unknown, sectionIndex: number, claimIndex: number): RiaReport['sections'][number]['claims'] {
  if (!isRecord(value) || typeof value.text !== 'string') return [];
  const categories = ['FACT', 'ANALYST_ASSUMPTION', 'TEMPLATE_DEFAULT', 'DERIVED', 'SIMULATED', 'LLM_NARRATIVE'] as const;
  const category = categories.find((candidate) => candidate === value.category) ?? 'LLM_NARRATIVE';
  return [{ id: typeof value.id === 'string' ? value.id : `claim-${sectionIndex}-${claimIndex}`, category, text: value.text, evidenceIds: Array.isArray(value.evidenceIds) ? value.evidenceIds.filter((id): id is string => typeof id === 'string') : [] }];
}

export function mapEvidenceSnapshotDto(dto: WireEvidenceSnapshotDto): EvidenceSnapshot {
  return {
    id: `${dto.projectId}:${dto.version}`,
    version: dto.version,
    status: dto.valid ? 'frozen' : 'draft',
    documentHashes: dto.documentHashes,
    acceptedCandidateIds: dto.acceptedCandidateIds,
    stakeholderModelVersion: Number.parseInt(dto.stakeholderModelVersion, 10) || 1,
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
