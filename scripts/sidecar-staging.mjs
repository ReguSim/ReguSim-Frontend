import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  closeSync,
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPOSITORY_ROOT = resolve(SCRIPT_DIRECTORY, '..');
const TARGET_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9_.-]{2,127}$/;
const COPY_BUFFER_BYTES = 1024 * 1024;

export function resolveTargetTriple(explicitTarget, environment = process.env) {
  const configured =
    explicitTarget ?? environment.REGUSIM_TARGET_TRIPLE ?? environment.TAURI_ENV_TARGET_TRIPLE;
  if (configured) return validateTargetTriple(configured);

  const direct = spawnSync('rustc', ['--print', 'host-tuple'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  if (direct.status === 0 && direct.stdout.trim()) {
    return validateTargetTriple(direct.stdout.trim());
  }

  const verbose = spawnSync('rustc', ['-vV'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  const host = /^host:\s*(\S+)\s*$/m.exec(verbose.stdout ?? '')?.[1];
  if (verbose.status === 0 && host) return validateTargetTriple(host);

  throw new Error(
    'Target triple tidak tersedia. Instal Rust untuk build desktop atau set REGUSIM_TARGET_TRIPLE secara eksplisit.',
  );
}

export function stageSidecar({
  source,
  target,
  repositoryRoot = DEFAULT_REPOSITORY_ROOT,
  force = false,
}) {
  if (!source) throw new Error('Stage memerlukan --source <path-ke-sidecar-terverifikasi>.');
  const targetTriple = validateTargetTriple(target);
  const sourcePath = resolve(source);
  assertRegularBinary(sourcePath, targetTriple, 'Source sidecar');
  const paths = stagedPaths(repositoryRoot, targetTriple);
  mkdirSync(paths.directory, { recursive: true, mode: 0o700 });

  if ((existsSync(paths.binary) || existsSync(paths.receipt)) && !force) {
    throw new Error(
      `Sidecar target ${targetTriple} sudah distage. Gunakan --force hanya setelah source baru diverifikasi.`,
    );
  }
  if (force) {
    rmSync(paths.binary, { force: true });
    rmSync(paths.receipt, { force: true });
  }

  try {
    copyFileSync(sourcePath, paths.binary, constants.COPYFILE_EXCL);
    if (!isWindowsTarget(targetTriple) && process.platform !== 'win32') {
      chmodSync(paths.binary, 0o755);
    }
    assertRegularBinary(paths.binary, targetTriple, 'Staged sidecar');
    const details = binaryDetails(paths.binary);
    const receipt = {
      schemaVersion: 1,
      targetTriple,
      filename: basename(paths.binary),
      sourceFilename: basename(sourcePath),
      sha256: details.sha256,
      sizeBytes: details.sizeBytes,
      stagedAt: new Date().toISOString(),
      releaseEvidence: false,
      note: 'Receipt staging lokal; bukan signature, SBOM, legal approval, atau release manifest.',
    };
    writeFileSync(paths.receipt, `${JSON.stringify(receipt, null, 2)}\n`, {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600,
    });
    return { ...receipt, binaryPath: paths.binary, receiptPath: paths.receipt };
  } catch (error) {
    rmSync(paths.binary, { force: true });
    rmSync(paths.receipt, { force: true });
    throw error;
  }
}

export function preflightSidecar({ target, repositoryRoot = DEFAULT_REPOSITORY_ROOT }) {
  const targetTriple = validateTargetTriple(target);
  const paths = stagedPaths(repositoryRoot, targetTriple);
  if (!existsSync(paths.binary)) {
    throw new Error(
      `Sidecar belum distage: ${paths.binary}. Jalankan pnpm sidecar:stage -- --source <binary> --target ${targetTriple}.`,
    );
  }
  if (!existsSync(paths.receipt)) {
    throw new Error(
      `Receipt staging tidak ditemukan: ${paths.receipt}. Stage ulang melalui pnpm sidecar:stage.`,
    );
  }
  assertRegularBinary(paths.binary, targetTriple, 'Staged sidecar');
  const receipt = parseReceipt(paths.receipt);
  const details = binaryDetails(paths.binary);
  if (
    receipt.schemaVersion !== 1 ||
    receipt.targetTriple !== targetTriple ||
    receipt.filename !== basename(paths.binary) ||
    receipt.sha256 !== details.sha256 ||
    receipt.sizeBytes !== details.sizeBytes
  ) {
    throw new Error('Sidecar atau receipt berubah setelah staging; stage ulang dari artifact terverifikasi.');
  }
  return {
    targetTriple,
    filename: receipt.filename,
    sha256: details.sha256,
    sizeBytes: details.sizeBytes,
    binaryPath: paths.binary,
    receiptPath: paths.receipt,
  };
}

function validateTargetTriple(value) {
  const normalized = String(value).trim();
  if (!TARGET_PATTERN.test(normalized)) {
    throw new Error(`Target triple tidak valid: ${normalized || '<kosong>'}.`);
  }
  return normalized;
}

function stagedPaths(repositoryRoot, targetTriple) {
  const directory = resolve(repositoryRoot, 'src-tauri', 'binaries');
  const extension = isWindowsTarget(targetTriple) ? '.exe' : '';
  const binary = resolve(directory, `regusim-local-api-${targetTriple}${extension}`);
  return { directory, binary, receipt: `${binary}.receipt.json` };
}

function isWindowsTarget(targetTriple) {
  return targetTriple.toLowerCase().includes('windows');
}

function assertRegularBinary(path, targetTriple, label) {
  if (!existsSync(path)) throw new Error(`${label} tidak ditemukan: ${path}.`);
  const metadata = lstatSync(path);
  if (!metadata.isFile() || metadata.isSymbolicLink() || metadata.size === 0) {
    throw new Error(`${label} harus berupa regular file non-kosong dan bukan symbolic link.`);
  }
  if (isWindowsTarget(targetTriple)) {
    const signature = Buffer.alloc(2);
    const descriptor = openSync(path, 'r');
    try {
      if (readSync(descriptor, signature, 0, signature.length, 0) !== 2 || signature.toString() !== 'MZ') {
        throw new Error(`${label} target Windows tidak memiliki header executable MZ.`);
      }
    } finally {
      closeSync(descriptor);
    }
  } else if (process.platform !== 'win32' && (metadata.mode & 0o111) === 0) {
    throw new Error(`${label} target non-Windows tidak memiliki executable bit.`);
  }
}

function binaryDetails(path) {
  const hash = createHash('sha256');
  const descriptor = openSync(path, 'r');
  const buffer = Buffer.allocUnsafe(COPY_BUFFER_BYTES);
  try {
    let bytesRead;
    do {
      bytesRead = readSync(descriptor, buffer, 0, buffer.length, null);
      if (bytesRead > 0) hash.update(buffer.subarray(0, bytesRead));
    } while (bytesRead > 0);
  } finally {
    closeSync(descriptor);
  }
  return { sha256: hash.digest('hex'), sizeBytes: statSync(path).size };
}

function parseReceipt(path) {
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    throw new Error(`Receipt staging bukan JSON object yang valid: ${path}.`);
  }
}

function parseCli(arguments_) {
  const values = { command: arguments_[0], source: null, target: null, force: false };
  for (let index = 1; index < arguments_.length; index += 1) {
    const argument = arguments_[index];
    if (argument === '--') continue;
    if (argument === '--force') {
      values.force = true;
      continue;
    }
    if (argument === '--source' || argument === '--target') {
      const value = arguments_[index + 1];
      if (!value || value.startsWith('--')) throw new Error(`${argument} memerlukan nilai.`);
      values[argument.slice(2)] = value;
      index += 1;
      continue;
    }
    throw new Error(`Argumen tidak dikenal: ${argument}.`);
  }
  return values;
}

function printUsage() {
  process.stderr.write(
    [
      'Usage:',
      '  node scripts/sidecar-staging.mjs stage --source <binary> [--target <triple>] [--force]',
      '  node scripts/sidecar-staging.mjs preflight [--target <triple>]',
      '',
      'Target diambil dari --target, REGUSIM_TARGET_TRIPLE, TAURI_ENV_TARGET_TRIPLE, atau rustc.',
    ].join('\n') + '\n',
  );
}

function main() {
  try {
    const input = parseCli(process.argv.slice(2));
    if (input.command !== 'stage' && input.command !== 'preflight') {
      printUsage();
      throw new Error('Command harus stage atau preflight.');
    }
    const target = resolveTargetTriple(input.target);
    const result =
      input.command === 'stage'
        ? stageSidecar({ source: input.source, target, force: input.force })
        : preflightSidecar({ target });
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Sidecar ${process.argv[2] ?? 'command'} gagal: ${error.message}\n`);
    process.exitCode = 1;
  }
}

const invokedUrl = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : null;
if (invokedUrl === import.meta.url) main();
