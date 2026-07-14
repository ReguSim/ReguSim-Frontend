import type {
  CandidatePatch,
  CompilerCandidate,
  CreateProjectInput,
  DocumentMetadataInput,
  DocumentRecord,
  ProjectSummary,
  Relationship,
  Scenario,
  ScenarioEvent,
  SourceAnchor,
  StakeholderAttribute,
  StakeholderCard,
} from '../../domain/models';
import type {
  WireCompilerCandidateDto,
  WireCreateProjectDto,
  WireDocumentDto,
  WireEvidenceSnapshotDto,
  WireJobDto,
  WireProjectDto,
  WireRelationshipDto,
  WireReviewCandidateDto,
  WireScenarioDto,
  WireScenarioEventDto,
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
    passageCount: null,
    parserStatus: dto.status === 'processing' ? 'parsing' : dto.status,
    parserVersion: dto.parserVersion,
    warnings: dto.warnings,
    ocrGenerated: null,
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
    validationIssues: null,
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
    exception: patch.exception,
    sanctionOrConsequence: patch.sanction,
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

export function mapScenarioDto(dto: WireScenarioDto, selectedDocumentIds: string[]): Scenario {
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
      mandatoryPrerequisiteIds: assignment.mandatoryPrerequisiteIds,
      exemptionConfirmed: assignment.exemptionConfirmed,
      provenance: assignment.provenance.kind,
      evidenceIds: assignment.provenance.evidenceIds,
    })),
    assumptions: [],
    evidenceSnapshot,
    scenario: latestScenario
      ? mapScenarioDto(latestScenario, dto.documents.map(({ id }) => id))
      : null,
    jobs: dto.jobs.map(mapJobDto),
    validation: null,
    simulation: null,
    results: null,
    report: null,
    auditEntries: [],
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

function mapEvidenceSnapshotDto(dto: WireEvidenceSnapshotDto): EvidenceSnapshot {
  return {
    id: `${dto.projectId}:${dto.version}`,
    version: dto.version,
    status: 'frozen',
    documentHashes: dto.documentHashes,
    acceptedCandidateIds: dto.acceptedCandidateIds,
    stakeholderModelVersion: Number.parseInt(dto.stakeholderModelVersion, 10) || 1,
    createdAt: dto.createdAt,
    frozenAt: dto.createdAt,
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
