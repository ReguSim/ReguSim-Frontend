import { afterEach, describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { HttpReguSimApi } from './HttpReguSimApi';
import { API_CONTRACT_VERSION, type WireReportDto } from './wire/contract-v1';

function response(data: unknown): Response {
  return new Response(JSON.stringify({ apiContractVersion: API_CONTRACT_VERSION, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function binaryResponse(content: string, contentType: string, sha256: string): Response {
  return new Response(new TextEncoder().encode(content), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(new TextEncoder().encode(content).byteLength),
      'X-Content-Sha256': sha256,
    },
  });
}

function parseJsonRequestBody(call: [RequestInfo | URL, RequestInit?]): unknown {
  const body = call[1]?.body;
  if (typeof body !== 'string') throw new Error('Expected a JSON request body.');
  return JSON.parse(body) as unknown;
}

const project = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Kajian kebijakan',
  description: '',
  policyQuestion: 'Apa friction implementasi?',
  classification: 'internal' as const,
  retentionDays: 365,
  status: 'active' as const,
  schemaVersion: 1,
  createdAt: '2026-07-14T00:00:00.000Z',
  updatedAt: '2026-07-14T01:00:00.000Z',
  counts: { documents: 0, pendingCandidates: 0, stakeholders: 0, obligations: 0, scenarios: 0, simulations: 0 },
};

const job = (id: string) => ({
  id,
  projectId: project.id,
  type: 'document_import' as const,
  status: 'queued' as const,
  progress: 0,
  phase: 'queued',
  cancelRequested: false,
  resultRef: null,
  errorCode: null,
  errorMessage: null,
  createdAt: '2026-07-14T01:00:00.000Z',
  startedAt: null,
  completedAt: null,
});

function reportDto(id: string): WireReportDto {
  return {
    id,
    simulationBatchId: '33333333-3333-4333-8333-333333333333',
    structured: {
      version: 'regusim-ria/1.0',
      title: 'Draft RIA',
      projectId: project.id,
      simulationBatchId: '33333333-3333-4333-8333-333333333333',
      scenario: {
        id: '44444444-4444-4444-8444-444444444444',
        name: 'Skenario',
        version: 1,
        policyObjective: 'Uji kebijakan.',
      },
      claims: [],
      sections: [],
      evidenceIndex: [],
      metrics: {
        runCount: 10,
        completedRuns: 10,
        stateDistribution: {
          not_assessed: 0,
          assessing: 0,
          clarification_requested: 0,
          preparing: 0,
          compliant: 1,
          partially_compliant: 0,
          delayed: 0,
          objecting: 0,
          non_compliant: 0,
          exempt: 0,
        },
        bottlenecks: [],
        sensitivity: {
          method: 'one_at_a_time',
          metric: 'delayed_or_non_compliant_rate',
          performed: false,
          complete: false,
          cancelled: false,
          reason: 'NO_VARIABLE_FACTORS',
          commonSeedSequence: true,
          seedBase: 42,
          seedSequence: [],
          runsPerArm: 0,
          runCapPerArm: 30,
          factorCap: 6,
          candidateFactorCount: 0,
          evaluatedFactorCount: 0,
          totalAdditionalRuns: 0,
          maximumAdditionalRuns: 360,
          capped: false,
          effects: [],
          disclaimer: 'Tidak dijalankan.',
        },
      },
      reactions: [],
      assumptions: [],
      manifest: {
        scenarioId: '44444444-4444-4444-8444-444444444444',
        scenarioVersion: 1,
        evidenceSnapshotVersion: 'snapshot-1',
        documentHashes: [],
        stakeholderModelVersion: 'stakeholder-v1',
        compilerVersion: 'compiler-v1',
        ruleSetVersion: 'rules-v1',
        modelManifest: null,
        embeddingManifest: null,
        applicationVersion: '0.1.0',
        seedBase: 42,
        locale: 'id-ID',
        timezone: 'Asia/Jakarta',
      },
      limitations: [],
    },
    markdown: '# Draft RIA',
    narrativeProvider: 'deterministic-fallback',
    modelManifest: null,
    promptManifest: { id: 'report-order', version: '1.0.0' },
    createdAt: '2026-07-14T02:00:00.000Z',
  };
}

describe('HttpReguSimApi canonical routes', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('maps runtime and sends the ephemeral local token header', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response({
      status: 'ready', apiVersion: '0.1.0', apiContractVersion: API_CONTRACT_VERSION, mode: 'production',
      database: { status: 'ready', engine: 'node:sqlite', sqliteVersion: '3.50.0' },
      model: { status: 'ready', provider: 'ollama', model: 'qwen3', reason: null },
      security: { loopbackOnly: true, tokenRequired: true, telemetryEnabled: false },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123/', token: 'ephemeral-token' });

    await expect(api.getRuntime()).resolves.toMatchObject({ api: 'ready', model: 'ready', database: 'ready', offline: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://127.0.0.1:43123/runtime');
    const headers = new Headers(init?.headers);
    expect(headers.get('x-regusim-token')).toBe('ephemeral-token');
    expect(headers.get('x-regusim-client')).toBeNull();
  });

  it('submits one manifest and retains every document import job', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response({
      jobs: [job('job-1'), job('job-2')],
      manifest: { updated: [], errors: [{ filename: 'dua.md', code: 'METADATA_REVIEW', message: 'Tanggal perlu ditinjau.' }] },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123', token: 'token' });
    const metadata = { title: 'Dokumen', issuer: 'Instansi', documentType: 'regulation' as const, status: 'official' as const, version: '1', language: 'id' };

    const batch = await api.importDocuments(project.id, [
      { file: new File(['satu'], 'satu.txt', { type: 'text/plain' }), metadata, role: 'focus_regulation' },
      { file: new File(['dua'], 'dua.md', { type: 'text/markdown' }), metadata, role: 'context' },
    ]);

    expect(batch.jobs.map(({ id }) => id)).toEqual(['job-1', 'job-2']);
    expect(batch.manifestErrors).toEqual([{ fileName: 'dua.md', code: 'METADATA_REVIEW', message: 'Tanggal perlu ditinjau.' }]);
    const [, init] = fetchMock.mock.calls[0]!;
    const form = init?.body as FormData;
    expect(form.getAll('files')).toHaveLength(2);
    const manifest = form.get('manifest');
    if (typeof manifest !== 'string') throw new Error('Expected a JSON manifest form field.');
    expect(JSON.parse(manifest)).toEqual({
      documents: [
        { filename: 'satu.txt', role: 'focus_regulation', metadata: { effectiveAt: null, issuer: 'Instansi', language: 'id', number: null, officialStatus: 'official', publishedAt: null, title: 'Dokumen', version: '1' } },
        { filename: 'dua.md', role: 'context', metadata: { effectiveAt: null, issuer: 'Instansi', language: 'id', number: null, officialStatus: 'official', publishedAt: null, title: 'Dokumen', version: '1' } },
      ],
    });
  });

  it('uses project status and ID-confirmed deletion routes', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ ...project, status: 'archived' }))
      .mockResolvedValueOnce(response({ projectId: project.id, deletedAt: '2026-07-14T02:00:00.000Z' }));
    vi.stubGlobal('fetch', fetchMock);
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123', token: 'token' });

    await api.archiveProject(project.id);
    await api.deleteProject(project.id, project.name);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`http://127.0.0.1:43123/projects/${project.id}/status`);
    expect(parseJsonRequestBody(fetchMock.mock.calls[0]!)).toEqual({ status: 'archived' });
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('DELETE');
    expect(parseJsonRequestBody(fetchMock.mock.calls[1]!)).toEqual({ confirmProjectId: project.id });
  });

  it('loads the latest RIA with GET and regenerates only after an explicit POST', async () => {
    const simulationId = '33333333-3333-4333-8333-333333333333';
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(reportDto('report-latest')))
      .mockResolvedValueOnce(response(reportDto('report-regenerated')));
    vi.stubGlobal('fetch', fetchMock);
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123', token: 'token' });

    await expect(api.getLatestReport(simulationId)).resolves.toMatchObject({
      id: 'report-latest',
    });
    await expect(api.createReport(simulationId)).resolves.toMatchObject({
      id: 'report-regenerated',
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `http://127.0.0.1:43123/simulations/${simulationId}/reports`,
    );
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('GET');
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('idempotency-key')).toBeNull();
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('POST');
    expect(parseJsonRequestBody(fetchMock.mock.calls[1]!)).toEqual({});
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('idempotency-key')).not.toBeNull();
  });

  it('downloads governed backup and report artifacts with authentication and integrity checks', async () => {
    const backupId = '22222222-2222-4222-8222-222222222222';
    const simulationId = '33333333-3333-4333-8333-333333333333';
    const backupContent = 'portable backup bytes';
    const backupSha256 = '05018e194d86702e17fef58ddde4c2c56e375043a3d21b0daf0d6292ad104c16';
    const pdfContent = '%PDF-demo bytes';
    const pdfSha256 = '74f5026ade73b49cf0aca8f66892b0a3f9ebf439bd27afb4a21f955f6d9cf1ec';
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ id: backupId, projectId: project.id, filename: 'backup.regusim-backup', contentType: 'application/vnd.regusim.backup', downloadPath: `/projects/${project.id}/backups/${backupId}/download`, sha256: backupSha256, sizeBytes: backupContent.length, schemaVersion: 1, includesSourceDocuments: true, createdAt: project.updatedAt }))
      .mockResolvedValueOnce(binaryResponse(backupContent, 'application/vnd.regusim.backup', backupSha256))
      .mockResolvedValueOnce(response([{ id: 'artifact-1', projectId: project.id, simulationBatchId: simulationId, reportId: 'report-1', kind: 'pdf', filename: 'ria.pdf', contentType: 'application/pdf', downloadPath: `/projects/${project.id}/artifacts/artifact-1/download`, sha256: pdfSha256, sizeBytes: pdfContent.length, createdAt: project.updatedAt }]))
      .mockResolvedValueOnce(binaryResponse(pdfContent, 'application/pdf', pdfSha256));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('crypto', webcrypto);
    const saveFile = vi.fn<(blob: Blob, filename: string) => void>();
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123', token: 'token', saveFile });

    await expect(api.backupProject(project.id)).resolves.toMatchObject({ backupId, downloaded: true, sizeBytes: backupContent.length });
    await expect(api.exportReport(project.id, simulationId, 'pdf')).resolves.toMatchObject({ format: 'pdf', downloaded: true, sizeBytes: pdfContent.length });

    expect(parseJsonRequestBody(fetchMock.mock.calls[0]!)).toEqual({ includeSourceDocuments: true });
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`http://127.0.0.1:43123/projects/${project.id}/backups/${backupId}/download`);
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('x-regusim-token')).toBe('token');
    expect(parseJsonRequestBody(fetchMock.mock.calls[2]!)).toEqual({ simulationBatchId: simulationId, formats: ['pdf'] });
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`http://127.0.0.1:43123/projects/${project.id}/artifacts/artifact-1/download`);
    expect(new Headers(fetchMock.mock.calls[3]?.[1]?.headers).get('x-regusim-token')).toBe('token');
    expect(saveFile).toHaveBeenNthCalledWith(1, expect.any(Blob), 'backup.regusim-backup');
    expect(saveFile).toHaveBeenNthCalledWith(2, expect.any(Blob), 'ria.pdf');
  });

  it('uses governed restore and diagnostic request bodies', async () => {
    const backupId = '22222222-2222-4222-8222-222222222222';
    const diagnosticContent = '{"ok":true}';
    const diagnosticSha256 = '4062edaf750fb8074e7e83e0c9028c94e32468a8b6f1614774328ef045150f93';
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response(project))
      .mockResolvedValueOnce(response({ id: 'diagnostic-1', projectId: project.id, filename: 'diagnostic.json', contentType: 'application/json; charset=utf-8', downloadPath: '/diagnostics/diagnostic-1/download', sha256: diagnosticSha256, sizeBytes: diagnosticContent.length, rawContentIncluded: true, redactions: ['token'], createdAt: project.updatedAt }))
      .mockResolvedValueOnce(binaryResponse(diagnosticContent, 'application/json; charset=utf-8', diagnosticSha256));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('crypto', webcrypto);
    const saveFile = vi.fn<(blob: Blob, filename: string) => void>();
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123', token: 'token', saveFile });

    await api.restoreProjectBackup(project.id, backupId);
    await expect(api.createDiagnosticBundle(project.id, true)).resolves.toMatchObject({ includesDocumentContent: true, redactions: ['token'], downloaded: true });

    expect(parseJsonRequestBody(fetchMock.mock.calls[0]!)).toEqual({ backupId });
    expect(parseJsonRequestBody(fetchMock.mock.calls[1]!)).toEqual({ projectId: project.id, includeRawContent: true, consent: true });
    expect(fetchMock.mock.calls[2]?.[0]).toBe('http://127.0.0.1:43123/diagnostics/diagnostic-1/download');
    expect(new Headers(fetchMock.mock.calls[2]?.[1]?.headers).get('x-regusim-token')).toBe('token');
    expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), 'diagnostic.json');
  });

  it('imports one portable backup file with the optional receipt checksum', async () => {
    const checksum = '05018e194d86702e17fef58ddde4c2c56e375043a3d21b0daf0d6292ad104c16';
    const backup = new File(['portable backup bytes'], 'policy.regusim-backup', {
      type: 'application/vnd.regusim.backup',
    });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response(project));
    vi.stubGlobal('fetch', fetchMock);
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123', token: 'token' });

    await expect(api.importProjectBackup(backup, checksum.toUpperCase())).resolves.toMatchObject({ id: project.id });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://127.0.0.1:43123/backups/import');
    expect(init?.method).toBe('POST');
    const headers = new Headers(init?.headers);
    expect(headers.get('x-regusim-token')).toBe('token');
    expect(headers.get('x-content-sha256')).toBe(checksum);
    expect(headers.get('content-type')).toBeNull();
    const body = init?.body as FormData;
    expect(body.getAll('backup')).toHaveLength(1);
    const uploaded = body.get('backup');
    expect(uploaded).toBeInstanceOf(File);
    expect(uploaded).toMatchObject({ name: backup.name, type: backup.type, size: backup.size });
  });

  it('maps the baseline graph and uses explicit proposal review routes', async () => {
    const baseline = {
      packId: 'regulatory-core',
      version: '2026.07',
      snapshotHash: 'baseline-hash',
      boundAt: '2026-07-16T00:00:00.000Z',
    };
    const graph = {
      projectId: project.id,
      baseline,
      approvedOverlayIds: [],
      approvedPolicyDeltaIds: ['delta-1'],
      nodes: [{
        id: 'node-1',
        kind: 'entity',
        label: 'Penyelenggara',
        data: { description: 'Pelaku yang diatur.' },
        origin: 'baseline',
        changeStatus: null,
        provenance: [{
          sourceType: 'context_pack', sourceId: 'baseline-source', documentId: null,
          passageId: null, sourceLocator: null, confidence: 0.96, issuer: 'OJK',
          jurisdiction: 'ID', effectiveDate: '2026-01-01', validFrom: '2026-01-01',
          validTo: null, version: '2026.07', reviewStatus: 'approved',
        }],
      }],
      edges: [],
      pendingChangeSetCount: 0,
      pendingPolicyDeltaCount: 0,
      snapshotHash: 'project-graph-hash',
      composedAt: '2026-07-16T01:00:00.000Z',
    };
    const changeSet = {
      id: 'change-set-1', projectId: project.id, documentId: 'document-1', baseline,
      candidateIds: [], reviewStatus: 'approved', reviewerNote: 'Sesuai passage.',
      operations: [], createdAt: '2026-07-16T01:00:00.000Z', reviewedAt: '2026-07-16T01:05:00.000Z',
    };
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response(graph))
      .mockResolvedValueOnce(response(changeSet));
    vi.stubGlobal('fetch', fetchMock);
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123', token: 'token' });

    await expect(api.getProjectGraph(project.id)).resolves.toMatchObject({
      baselineBinding: { packId: 'regulatory-core', version: '2026.07', graphNodeCount: 1 },
      composition: { snapshotReady: true, snapshotHash: 'project-graph-hash' },
      nodes: [{ id: 'node-1', label: 'Penyelenggara', origin: 'baseline', confidence: 0.96 }],
    });
    await api.reviewGraphChangeSet(project.id, 'change-set-1', 'approved', 'Sesuai passage.');

    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      `http://127.0.0.1:43123/projects/${project.id}/graph-change-sets/change-set-1/review`,
    );
    expect(parseJsonRequestBody(fetchMock.mock.calls[1]!)).toEqual({
      reviewStatus: 'approved',
      reviewerNote: 'Sesuai passage.',
    });
  });
});
