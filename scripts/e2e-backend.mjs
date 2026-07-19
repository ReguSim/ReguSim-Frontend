import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePairedBackendRoot } from './paired-backend-root.mjs';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(scriptDirectory, '..');
const backendRoot = resolvePairedBackendRoot(frontendRoot);
const backendEntry = join(backendRoot, 'dist', 'main.js');
const dataDirectory = mkdtempSync(join(tmpdir(), 'regusim-real-e2e-'));
const token = 'regusim-real-e2e-token-2026-07-14';

if (!existsSync(backendEntry)) {
  cleanup();
  throw new Error(
    `Backend build tidak ditemukan di ${backendEntry}. Jalankan build repository backend terlebih dahulu.`,
  );
}

const child = spawn(process.execPath, [backendEntry], {
  cwd: backendRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    REGUSIM_HOST: '127.0.0.1',
    REGUSIM_PORT: '43124',
    REGUSIM_DATA_DIR: dataDirectory,
    REGUSIM_SESSION_TOKEN: token,
    REGUSIM_ALLOWED_ORIGINS: 'http://127.0.0.1:1421',
    REGUSIM_OLLAMA_MODEL: '',
    REGUSIM_OLLAMA_EMBEDDING_MODEL: '',
  },
});

let stopping = false;

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    child.kill(signal);
  });
}

child.on('error', (error) => {
  cleanup();
  throw error;
});

child.on('exit', (code, signal) => {
  cleanup();
  if (stopping || signal) process.exit(0);
  process.exit(code ?? 1);
});

function cleanup() {
  const tempRoot = resolve(tmpdir());
  const relativePath = relative(tempRoot, resolve(dataDirectory));
  if (
    relativePath.startsWith('..') ||
    relativePath.includes(`..${sep}`) ||
    basename(dataDirectory).startsWith('regusim-real-e2e-') === false
  ) {
    throw new Error('Refusing to clean an unexpected E2E data directory.');
  }
  if (existsSync(dataDirectory)) rmSync(dataDirectory, { recursive: true, force: true });
}
