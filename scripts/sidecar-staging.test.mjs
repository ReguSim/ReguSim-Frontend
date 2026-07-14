import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { preflightSidecar, resolveTargetTriple, stageSidecar } from './sidecar-staging.mjs';

const WINDOWS_TARGET = 'x86_64-pc-windows-msvc';

test('stages a target-triple sidecar and verifies its receipt', () => {
  const root = mkdtempSync(join(tmpdir(), 'regusim-sidecar-'));
  try {
    const source = join(root, 'source.exe');
    const binary = Buffer.alloc(128, 0);
    binary.write('MZ');
    writeFileSync(source, binary);
    const staged = stageSidecar({ source, target: WINDOWS_TARGET, repositoryRoot: root });
    const verified = preflightSidecar({ target: WINDOWS_TARGET, repositoryRoot: root });
    assert.equal(verified.sha256, staged.sha256);
    assert.equal(verified.sizeBytes, 128);
    assert.match(verified.filename, /regusim-local-api-x86_64-pc-windows-msvc\.exe$/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('fails closed when a staged sidecar is modified', () => {
  const root = mkdtempSync(join(tmpdir(), 'regusim-sidecar-'));
  try {
    const source = join(root, 'source.exe');
    const binary = Buffer.alloc(128, 0);
    binary.write('MZ');
    writeFileSync(source, binary);
    const staged = stageSidecar({ source, target: WINDOWS_TARGET, repositoryRoot: root });
    appendFileSync(staged.binaryPath, Buffer.from([1]));
    assert.throws(
      () => preflightSidecar({ target: WINDOWS_TARGET, repositoryRoot: root }),
      /berubah setelah staging/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('validates an explicit target without requiring a Rust toolchain', () => {
  assert.equal(resolveTargetTriple(WINDOWS_TARGET, {}), WINDOWS_TARGET);
  assert.throws(() => resolveTargetTriple('../escape', {}), /tidak valid/);
});
