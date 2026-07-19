import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HttpReguSimApi } from '../src/api/HttpReguSimApi';
import { resolvePairedBackendRoot } from '../scripts/paired-backend-root.mjs';

const SESSION_TOKEN = 'regusim-http-integration-token-2026-07-14';

describe('real local HTTP persistence spine', () => {
  let backend: ChildProcessWithoutNullStreams | null = null;
  let backendEntry: string;
  let backendRoot: string;
  let dataDirectory: string;
  let origin: string;
  let logs = '';

  beforeAll(async () => {
    backendRoot = resolvePairedBackendRoot(resolve(dirname(import.meta.filename), '..'));
    backendEntry = join(backendRoot, 'dist', 'main.js');
    if (!existsSync(backendEntry)) {
      throw new Error(
        `Backend build tidak ditemukan di ${backendEntry}. Jalankan build repository backend terlebih dahulu.`,
      );
    }
    dataDirectory = mkdtempSync(join(tmpdir(), 'regusim-http-integration-'));
    origin = `http://127.0.0.1:${await reservePort()}`;
    backend = await startBackend();
  });

  afterAll(async () => {
    await stopBackend(backend);
    backend = null;
    cleanupDataDirectory(dataDirectory);
  });

  it('creates through HttpReguSimApi and reopens after a production backend restart', async () => {
    const api = new HttpReguSimApi({ origin, token: SESSION_TOKEN });
    const runtime = await api.getRuntime();
    expect(runtime.api).toBe('degraded');
    expect(runtime.offline).toBe(true);

    const created = await api.createProject({
      name: 'Integration Restart Project',
      policyQuestion: 'Apakah project tetap tersedia setelah backend lokal dimulai ulang?',
      classification: 'public',
      retentionDays: 30,
    });
    expect((await api.listProjects()).map(({ id }) => id)).toEqual([created.id]);

    await stopBackend(backend);
    backend = await startBackend();

    const reopenedApi = new HttpReguSimApi({ origin, token: SESSION_TOKEN });
    const reopened = await reopenedApi.getWorkspace(created.id);
    expect(reopened.project).toMatchObject({
      id: created.id,
      name: 'Integration Restart Project',
      classification: 'public',
    });
    expect(reopened.auditEntries.map(({ action }) => action)).toContain('project.created');
  });

  async function startBackend(): Promise<ChildProcessWithoutNullStreams> {
    logs = '';
    const port = new URL(origin).port;
    const child = spawn(process.execPath, [backendEntry], {
      cwd: backendRoot,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        REGUSIM_HOST: '127.0.0.1',
        REGUSIM_PORT: port,
        REGUSIM_DATA_DIR: dataDirectory,
        REGUSIM_SESSION_TOKEN: SESSION_TOKEN,
        REGUSIM_ALLOWED_ORIGINS: 'http://127.0.0.1:1421',
        REGUSIM_OLLAMA_MODEL: '',
        REGUSIM_OLLAMA_EMBEDDING_MODEL: '',
      },
    });
    child.stdout.on('data', (chunk: Buffer) => {
      logs += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      logs += chunk.toString('utf8');
    });
    child.on('error', (error) => {
      logs += `\n${error.stack ?? error.message}`;
    });
    await waitForHealth(child);
    return child;
  }

  async function waitForHealth(child: ChildProcessWithoutNullStreams): Promise<void> {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(`Backend berhenti sebelum siap (${child.exitCode}).\n${logs}`);
      }
      try {
        const response = await fetch(`${origin}/health`, { signal: AbortSignal.timeout(500) });
        if (response.ok) return;
      } catch {
        // Listener production belum siap; coba lagi sampai deadline.
      }
      await delay(50);
    }
    throw new Error(`Backend tidak siap dalam 10 detik.\n${logs}`);
  }
});

async function stopBackend(child: ChildProcessWithoutNullStreams | null): Promise<void> {
  if (!child || processHasExited(child)) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  await Promise.race([
    exited,
    delay(5_000).then(() => {
      if (!processHasExited(child) && child.pid) process.kill(child.pid, 'SIGKILL');
    }),
  ]);
  if (!processHasExited(child)) {
    await Promise.race([
      exited,
      delay(5_000).then(() => {
        throw new Error('Backend integration tidak berhenti dalam 10 detik.');
      }),
    ]);
  }
}

function processHasExited(child: ChildProcessWithoutNullStreams): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

async function reservePort(): Promise<number> {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Gagal memilih port E2E loopback.');
  const port = address.port;
  server.close();
  await once(server, 'close');
  return port;
}

function cleanupDataDirectory(path: string | undefined): void {
  if (!path) return;
  const tempRoot = resolve(tmpdir());
  const target = resolve(path);
  const relativePath = relative(tempRoot, target);
  if (
    relativePath.startsWith('..') ||
    relativePath.includes(`..${sep}`) ||
    basename(target).startsWith('regusim-http-integration-') === false
  ) {
    throw new Error('Refusing to clean an unexpected integration-test directory.');
  }
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));
}
