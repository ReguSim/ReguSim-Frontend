import { describe, expect, it } from 'vitest';
import {
  mapCandidateDto,
  mapDocumentDto,
  mapProjectDto,
  mapRelationshipDto,
  mapReportDto,
  mapScenarioDto,
  mapSimulationBatchDto,
  mapSensitivityAnalysisDto,
  mapSourceAnchorDto,
  mapStakeholderDto,
  mapTimeToCompliantDays,
  mapWorkspaceDto,
  toCandidateReviewDto,
  toScenarioUpsertDto,
  toStakeholderUpsertDto,
} from './mappers';
import type {
  WireCompilerCandidateDto,
  WireDocumentDto,
  WireProjectDto,
  WireRelationshipDto,
  WireReportDto,
  WireScenarioDto,
  WireSimulationBatchDto,
  WireSensitivityAnalysisDto,
  WireStakeholderDto,
  WireWorkspaceDto,
} from './contract-v1';

const provenance = {
  kind: 'evidence' as const,
  evidenceIds: ['passage-1'],
  confidence: 0.82,
};

describe('backend contract mappers', () => {
  it('retains the exact source composition from a simulation manifest', () => {
    const batch: WireSimulationBatchDto = {
      id: 'simulation-1',
      projectId: 'project-1',
      scenarioId: 'scenario-1',
      scenarioVersion: 2,
      status: 'completed',
      runCount: 10,
      completedRuns: 10,
      cancelRequested: false,
      seedBase: 42,
      jobId: 'job-1',
      aggregate: null,
      manifest: {
        scenarioId: 'scenario-1',
        scenarioVersion: 2,
        evidenceSnapshotVersion: 'evidence-v1',
        documentHashes: ['document-hash'],
        stakeholderModelVersion: 'stakeholder-v1',
        compilerVersion: 'compiler-v1',
        ruleSetVersion: 'rules-v1',
        modelManifest: null,
        embeddingManifest: null,
        applicationVersion: '0.1.0',
        seedBase: 42,
        locale: 'id-ID',
        timezone: 'Asia/Jakarta',
        sourceComposition: {
          baseline: {
            packId: 'regusim-id-finance-baseline',
            version: '1.0.1',
            snapshotHash: 'baseline-hash',
            boundAt: '2026-07-16T00:00:00.000Z',
          },
          approvedOverlayIds: ['overlay-1'],
          approvedPolicyDeltaIds: ['delta-1'],
          focusRegulationDocumentIds: ['document-1'],
          graphSnapshotHash: 'graph-hash',
        },
      },
      createdAt: '2026-07-16T00:00:00.000Z',
      completedAt: '2026-07-16T00:01:00.000Z',
    };

    expect(mapSimulationBatchDto(batch).manifest?.sourceComposition).toEqual({
      baseline: {
        packId: 'regusim-id-finance-baseline',
        version: '1.0.1',
        snapshotHash: 'baseline-hash',
        boundAt: '2026-07-16T00:00:00.000Z',
      },
      approvedOverlayIds: ['overlay-1'],
      approvedPolicyDeltaIds: ['delta-1'],
      focusRegulationDocumentIds: ['document-1'],
      graphSnapshotHash: 'graph-hash',
    });
  });

  it('maps canonical persisted-run timing percentiles without synthetic fallbacks', () => {
    expect(
      mapTimeToCompliantDays({
        p10: 12.4,
        p50: 25,
        p90: 47.6,
        observedRunCount: 81,
        totalRunCount: 100,
        population: 'persisted_runs_reaching_compliant',
        method: 'linear_interpolation_r7',
      }),
    ).toEqual({
      medianDaysToCompliant: 25,
      p10DaysToCompliant: 12.4,
      p90DaysToCompliant: 47.6,
      timeToCompliantObservedRunCount: 81,
      timeToCompliantTotalRunCount: 100,
      timeToCompliantPopulation: 'persisted_runs_reaching_compliant',
      timeToCompliantMethod: 'linear_interpolation_r7',
    });

    expect(
      mapTimeToCompliantDays({
        p10: null,
        p50: null,
        p90: null,
        observedRunCount: 0,
        totalRunCount: 100,
        population: 'persisted_runs_reaching_compliant',
        method: 'linear_interpolation_r7',
      }),
    ).toMatchObject({
      medianDaysToCompliant: null,
      p10DaysToCompliant: null,
      p90DaysToCompliant: null,
      timeToCompliantObservedRunCount: 0,
    });
  });

  it('preserves confidential classification and project counters', () => {
    const dto: WireProjectDto = {
      id: 'project-1',
      name: 'Kajian terbatas',
      description: '',
      policyQuestion: 'Apa friction point implementasi?',
      classification: 'confidential',
      retentionDays: 180,
      status: 'active',
      schemaVersion: 1,
      createdAt: '2026-07-14T00:00:00.000Z',
      updatedAt: '2026-07-14T01:00:00.000Z',
    };

    expect(
      mapProjectDto(dto, { documentCount: 2, acceptedClauseCount: 4, simulationCount: 1 }),
    ).toMatchObject({
      classification: 'confidential',
      documentCount: 2,
      acceptedClauseCount: 4,
      simulationCount: 1,
    });
  });

  it('maps exact anchor offsets to an analyst-facing source anchor', () => {
    const anchor = mapSourceAnchorDto(
      {
        documentId: 'document-1',
        page: 8,
        section: 'Pasal 8 ayat (1)',
        paragraph: 1,
        startOffset: 120,
        endOffset: 188,
        excerpt: 'Penyelenggara menyampaikan laporan awal paling lambat 24 jam.',
      },
      'passage-1',
    );

    expect(anchor).toEqual({
      documentId: 'document-1',
      passageId: 'passage-1',
      page: 8,
      section: 'Pasal 8 ayat (1)',
      paragraph: 1,
      quote: 'Penyelenggara menyampaikan laporan awal paling lambat 24 jam.',
    });
  });

  it('maps document and compiler DTOs without leaking wire names into UI', () => {
    const document: WireDocumentDto = {
      id: 'document-1',
      projectId: 'project-1',
      originalName: 'rancangan.pdf',
      storedName: 'document-1.pdf',
      kind: 'pdf',
      sha256: 'abc',
      sizeBytes: 2048,
      issuer: null,
      title: null,
      number: null,
      publishedAt: null,
      effectiveAt: null,
      officialStatus: 'draft',
      version: '0.1',
      language: 'id',
      parserVersion: 'parser@1',
      status: 'processing',
      warnings: [],
      passageCount: 0,
      pageCount: null,
      hasTextLayer: null,
      ocrGenerated: false,
      importedAt: '2026-07-14T00:00:00.000Z',
    };
    expect(mapDocumentDto(document)).toMatchObject({
      fileName: 'rancangan.pdf',
      documentType: 'draft_regulation',
      parserStatus: 'parsing',
      issuer: 'Belum diisi',
    });

    const candidate: WireCompilerCandidateDto = {
      id: 'candidate-1',
      projectId: 'project-1',
      passageId: 'passage-1',
      sourceAnchor: {
        documentId: 'document-1',
        page: 8,
        section: 'Pasal 8',
        paragraph: 1,
        startOffset: 0,
        endOffset: 20,
        excerpt: 'Wajib melapor 24 jam.',
      },
      modality: 'obligation',
      actorCandidate: 'Penyelenggara',
      action: 'melapor',
      object: 'insiden material',
      trigger: 'insiden teridentifikasi',
      deadline: '24 jam',
      frequency: null,
      threshold: null,
      exception: null,
      sanctionOrConsequence: null,
      sector: 'keuangan digital',
      extractionConfidence: 0.81,
      provenance,
      reviewStatus: 'pending',
      validationIssues: [],
      reviewerNote: null,
      materializedStakeholderId: null,
      materializedObligationId: null,
      createdAt: '2026-07-14T00:00:00.000Z',
      reviewedAt: null,
    };
    const viewModel = mapCandidateDto(candidate);
    expect(viewModel).toMatchObject({ actorName: 'Penyelenggara', confidence: 0.81 });
    expect(
      toCandidateReviewDto({ action: 'menyampaikan laporan', reviewStatus: 'edited' }, viewModel),
    ).toMatchObject({
      action: 'menyampaikan laporan',
      reviewStatus: 'accepted',
      reviewerNote: 'Nilai diperbaiki oleh analis.',
    });
  });

  it('maps canonical stakeholder and relationship variants', () => {
    const stakeholder: WireStakeholderDto = {
      id: 'stakeholder-1',
      projectId: 'project-1',
      name: 'Asosiasi Industri',
      aliases: ['Asosiasi'],
      type: 'association',
      sector: null,
      jurisdiction: null,
      roles: ['intermediary'],
      attributes: [
        {
          key: 'influence',
          distribution: { type: 'categorical', values: [{ value: 0.8, probability: 1 }] },
          provenance,
        },
        {
          key: 'uncertainty',
          distribution: null,
          provenance: {
            kind: 'template',
            evidenceIds: [],
            confidence: 0,
            note: 'Belum diketahui; wajib review.',
          },
        },
      ],
      provenance,
      version: 1,
      createdAt: '2026-07-14T00:00:00.000Z',
      updatedAt: '2026-07-14T00:00:00.000Z',
    };
    const mappedStakeholder = mapStakeholderDto(stakeholder);
    expect(mappedStakeholder).toMatchObject({
      aliases: ['Asosiasi'],
      roles: ['intermediary'],
      sector: 'Belum ditentukan',
    });
    expect(mappedStakeholder.attributes.find(({ key }) => key === 'uncertainty')).toMatchObject({
      distribution: null,
      provenance: 'template',
    });
    expect(
      toStakeholderUpsertDto(mappedStakeholder).attributes.find(
        ({ key }) => key === 'uncertainty',
      ),
    ).toMatchObject({
      distribution: null,
      provenance: { kind: 'template', confidence: 0 },
    });

    const relationship: WireRelationshipDto = {
      id: 'relationship-1',
      projectId: 'project-1',
      sourceStakeholderId: 'stakeholder-1',
      targetStakeholderId: 'stakeholder-2',
      type: 'competes_with',
      strength: { type: 'uniform', min: 0.2, max: 0.6 },
      bidirectional: true,
      provenance,
      version: 2,
      createdAt: '2026-07-14T00:00:00.000Z',
      updatedAt: '2026-07-14T00:00:00.000Z',
    };
    expect(mapRelationshipDto(relationship)).toMatchObject({
      sourceId: 'stakeholder-1',
      targetId: 'stakeholder-2',
      type: 'competes_with',
      bidirectional: true,
      confidence: 0.82,
    });
  });

  it('round-trips canonical scenario fields through the view model', () => {
    const scenario: WireScenarioDto = {
      id: 'scenario-1',
      projectId: 'project-1',
      name: 'Skenario utama',
      version: 2,
      status: 'ready',
      policyObjective: 'Uji masa transisi.',
      startDate: '2026-08-01',
      horizonDays: 180,
      selectedDocumentIds: ['document-1'],
      stakeholderIds: ['stakeholder-1'],
      obligationIds: ['obligation-1'],
      assignmentIds: ['assignment-1'],
      parameters: [
        {
          key: 'enforcement_intensity',
          distribution: { type: 'fixed', value: 0.6 },
          provenance,
        },
      ],
      events: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          atDay: 14,
          type: 'consultation_opened',
          sourceStakeholderId: null,
          targetStakeholderIds: ['stakeholder-1'],
          targetObligationIds: ['obligation-1'],
          severity: { type: 'fixed', value: 0.5 },
          payload: {},
          provenance,
          parentEventId: null,
          hop: 0,
        },
      ],
      evidenceSnapshotVersion: 'evidence-v2',
      ruleSetVersion: '1.0.0',
      randomSeed: 42,
      runCount: 200,
      author: 'Analis',
      createdAt: '2026-07-14T00:00:00.000Z',
      updatedAt: '2026-07-14T01:00:00.000Z',
    };

    const viewModel = mapScenarioDto(scenario, ['document-1']);
    expect(viewModel.events[0]).toMatchObject({
      date: '2026-08-15',
      atDay: 14,
      type: 'consultation_opened',
    });
    expect(toScenarioUpsertDto(viewModel)).toMatchObject({
      stakeholderIds: ['stakeholder-1'],
      assignmentIds: ['assignment-1'],
      randomSeed: 42,
      events: [{ atDay: 14, type: 'consultation_opened' }],
    });
  });

  it('composes an honest empty workspace from the canonical aggregate', () => {
    const workspace: WireWorkspaceDto = {
      project: {
        id: 'project-empty',
        name: 'Proyek baru',
        description: '',
        policyQuestion: 'Apa dampak implementasinya?',
        classification: 'public',
        retentionDays: 365,
        status: 'active',
        schemaVersion: 1,
        createdAt: '2026-07-14T00:00:00.000Z',
        updatedAt: '2026-07-14T00:00:00.000Z',
      },
      documents: [],
      compilerCandidates: [],
      stakeholders: [],
      obligations: [],
      relationships: [],
      assignments: [],
      scenarios: [],
      jobs: [],
      assumptions: [],
      auditEntries: [],
      evidenceSnapshot: null,
      latestSimulationBatchId: null,
    };

    expect(mapWorkspaceDto(workspace)).toMatchObject({
      project: { documentCount: 0, acceptedClauseCount: 0, simulationCount: 0 },
      documents: [],
      candidates: [],
      assumptions: [],
      evidenceSnapshot: null,
      scenario: null,
      validation: null,
      simulation: null,
      results: null,
      report: null,
      auditEntries: [],
    });
  });

  it('preserves bounded OAT sensitivity arms and resolves stakeholder scope labels', () => {
    const dto: WireSensitivityAnalysisDto = {
      method: 'one_at_a_time',
      metric: 'delayed_or_non_compliant_rate',
      performed: true,
      complete: true,
      cancelled: false,
      reason: null,
      commonSeedSequence: true,
      seedBase: 42,
      seedSequence: [42, 43],
      runsPerArm: 2,
      runCapPerArm: 30,
      factorCap: 6,
      candidateFactorCount: 1,
      evaluatedFactorCount: 1,
      totalAdditionalRuns: 4,
      maximumAdditionalRuns: 360,
      capped: false,
      effects: [
        {
          factorId: 'stakeholder:stakeholder-1:data_readiness',
          scope: { type: 'stakeholder_attribute', stakeholderId: 'stakeholder-1', key: 'data_readiness' },
          lowValue: 0.2,
          highValue: 0.8,
          baselineMetric: 0.4,
          lowMetric: 0.55,
          highMetric: 0.25,
          magnitude: -0.3,
          absoluteMagnitude: 0.3,
          direction: 'decreases_risk',
          lowArmHash: 'persisted-low-hash',
          highArmHash: 'persisted-high-hash',
        },
      ],
      disclaimer: 'Model sensitivity only.',
    };

    expect(mapSensitivityAnalysisDto(dto, [{ id: 'stakeholder-1', name: 'Bank Pelapor' }])).toMatchObject({
      commonSeedSequence: true,
      effects: [
        {
          scope: { id: 'stakeholder-1', label: 'Bank Pelapor · Kesiapan data' },
          lowArmHash: 'persisted-low-hash',
          highArmHash: 'persisted-high-hash',
          magnitude: -0.3,
        },
      ],
    });
  });

  it('resolves canonical RIA section claim IDs without allowing narrative text replacement', () => {
    const report: WireReportDto = {
      id: 'report-1',
      simulationBatchId: 'simulation-1',
      structured: {
        version: 'regusim-ria/1.0',
        title: 'Draft RIA',
        projectId: 'project-1',
        simulationBatchId: 'simulation-1',
        scenario: { id: 'scenario-1', name: 'Skenario', version: 1, policyObjective: 'Uji kebijakan.' },
        claims: [
          { id: 'claim-1', category: 'FACT', text: 'Teks deterministik satu.', evidenceIds: ['passage-1'], assumptionKeys: [] },
          { id: 'claim-2', category: 'SIMULATED', text: 'Teks deterministik dua.', evidenceIds: [], assumptionKeys: ['timeline_pressure'] },
        ],
        sections: [{ id: 'summary', title: 'Ringkasan', narrative: 'Urutan naratif.', claimIds: ['claim-2', 'claim-1'] }],
        evidenceIndex: [{ id: 'passage-1', documentId: 'document-1', documentTitle: 'Dokumen', page: 2, section: 'Pasal 2', paragraph: 1, excerpt: 'Anchor exact.' }],
        metrics: {
          runCount: 10,
          completedRuns: 10,
          stateDistribution: { not_assessed: 0, assessing: 0, clarification_requested: 0, preparing: 0, compliant: 1, partially_compliant: 0, delayed: 0, objecting: 0, non_compliant: 0, exempt: 0 },
          bottlenecks: [],
          sensitivity: {
            method: 'one_at_a_time', metric: 'delayed_or_non_compliant_rate', performed: false, complete: false, cancelled: false,
            reason: 'NO_VARIABLE_FACTORS', commonSeedSequence: true, seedBase: 42, seedSequence: [], runsPerArm: 0,
            runCapPerArm: 30, factorCap: 6, candidateFactorCount: 0, evaluatedFactorCount: 0, totalAdditionalRuns: 0,
            maximumAdditionalRuns: 360, capped: false, effects: [], disclaimer: 'Tidak dijalankan.',
          },
        },
        reactions: [],
        assumptions: [],
        manifest: {
          scenarioId: 'scenario-1', scenarioVersion: 1, evidenceSnapshotVersion: 'evidence-1', documentHashes: ['hash-1'],
          stakeholderModelVersion: 'model-1', compilerVersion: 'compiler-1', ruleSetVersion: 'rules-1', modelManifest: null,
          embeddingManifest: null, applicationVersion: '0.1.0', seedBase: 42, locale: 'id-ID', timezone: 'Asia/Jakarta',
        },
        limitations: ['Perlu review manusia.'],
      },
      markdown: '# Draft RIA',
      narrativeProvider: 'deterministic-fallback',
      modelManifest: null,
      promptManifest: { id: 'ria-order', version: '1.0.0' },
      createdAt: '2026-07-14T00:00:00.000Z',
    };

    expect(mapReportDto(report)).toMatchObject({
      schemaVersion: 'regusim-ria/1.0',
      narrativeProvider: 'deterministic-fallback',
      sections: [{ narrative: 'Urutan naratif.', claims: [{ id: 'claim-2', text: 'Teks deterministik dua.' }, { id: 'claim-1', text: 'Teks deterministik satu.' }] }],
      evidenceIndex: [{ passageId: 'passage-1', quote: 'Anchor exact.' }],
      limitations: ['Perlu review manusia.'],
    });
  });
});
