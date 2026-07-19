import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

function isBackendRoot(candidate) {
  return existsSync(join(candidate, 'package.json'));
}

export function resolvePairedBackendRoot(frontendRoot) {
  const configured = process.env.REGUSIM_BACKEND_ROOT?.trim();
  const candidates = [
    configured ? resolve(configured) : null,
    resolve(frontendRoot, '..', 'ReguSim-Backend'),
    resolve(frontendRoot, '..', 'backend'),
  ].filter(Boolean);
  const backendRoot = candidates.find(isBackendRoot);
  if (backendRoot) return backendRoot;
  throw new Error(
    `Repository backend pasangan tidak ditemukan. Set REGUSIM_BACKEND_ROOT atau letakkan checkout di salah satu path: ${candidates.join(', ')}`,
  );
}
