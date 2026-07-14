import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpReguSimApi } from './HttpReguSimApi';
import { API_CONTRACT_VERSION } from './wire/contract-v1';

function response(data: unknown): Response {
  return new Response(JSON.stringify({ apiContractVersion: API_CONTRACT_VERSION, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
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
      { file: new File(['satu'], 'satu.txt', { type: 'text/plain' }), metadata },
      { file: new File(['dua'], 'dua.md', { type: 'text/markdown' }), metadata },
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
        { filename: 'satu.txt', metadata: { effectiveAt: null, issuer: 'Instansi', language: 'id', number: null, officialStatus: 'official', publishedAt: null, title: 'Dokumen', version: '1' } },
        { filename: 'dua.md', metadata: { effectiveAt: null, issuer: 'Instansi', language: 'id', number: null, officialStatus: 'official', publishedAt: null, title: 'Dokumen', version: '1' } },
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

  it('uses governed artifact request bodies without inventing file paths', async () => {
    const backupId = '22222222-2222-4222-8222-222222222222';
    const simulationId = '33333333-3333-4333-8333-333333333333';
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ id: backupId, projectId: project.id, filename: 'backup.zip', sha256: 'abc', sizeBytes: 20, schemaVersion: 1, includesSourceDocuments: true, createdAt: project.updatedAt }))
      .mockResolvedValueOnce(response(project))
      .mockResolvedValueOnce(response([{ id: 'artifact-1', kind: 'pdf', filename: 'ria.pdf', sha256: 'def', sizeBytes: 12, createdAt: project.updatedAt }]))
      .mockResolvedValueOnce(response({ id: 'diagnostic-1', projectId: project.id, filename: 'diagnostic.zip', sha256: 'ghi', sizeBytes: 9, rawContentIncluded: true, redactions: ['token'], createdAt: project.updatedAt }));
    vi.stubGlobal('fetch', fetchMock);
    const api = new HttpReguSimApi({ origin: 'http://127.0.0.1:43123', token: 'token' });

    await expect(api.backupProject(project.id)).resolves.toMatchObject({ backupId, path: null });
    await api.restoreProjectBackup(project.id, backupId);
    await expect(api.exportReport(project.id, simulationId, 'pdf')).resolves.toMatchObject({ format: 'pdf', path: null });
    await expect(api.createDiagnosticBundle(project.id, true)).resolves.toMatchObject({ includesDocumentContent: true, redactions: ['token'] });

    expect(parseJsonRequestBody(fetchMock.mock.calls[0]!)).toEqual({ includeSourceDocuments: true });
    expect(parseJsonRequestBody(fetchMock.mock.calls[1]!)).toEqual({ backupId });
    expect(parseJsonRequestBody(fetchMock.mock.calls[2]!)).toEqual({ simulationBatchId: simulationId, formats: ['pdf'] });
    expect(parseJsonRequestBody(fetchMock.mock.calls[3]!)).toEqual({ projectId: project.id, includeRawContent: true, consent: true });
  });
});
