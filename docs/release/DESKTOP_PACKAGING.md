# Desktop Sidecar Packaging and Offline Bundle Gate

This procedure prepares a desktop build candidate without pretending that source code, a staged executable, or a successful web build is a signed release. The canonical cross-repository release policy remains in the backend repository under `docs/release/` and `docs/governance/RELEASE_GATE.md`.

## Current source-checkout status

The repository declares `binaries/regusim-local-api` through Tauri `bundle.externalBin`, but it deliberately does not contain the executable. At the time this procedure was added:

- Rust, Cargo, MSVC, Windows SDK build evidence, SignTool, and an approved signing certificate were unavailable;
- `src-tauri/Cargo.lock` had not been generated and reviewed;
- no backend self-contained Windows executable, final SBOM, notices, release manifest, or installer existed;
- packaged desktop, clean-machine, offline/no-egress, migration, and recovery E2E had not run.

Therefore the current status is **source implementation with packaging preflight**, not a packaged, signed, or production-ready pilot.

## Required sidecar input

The paired backend release process must supply one self-contained executable for the exact target. For Windows x64 the expected logical input is `regusim-local-api.exe`; the backend build evidence must show that it contains or safely resolves everything required at runtime, including:

- the exact Node.js/SQLite runtime or another approved native runtime;
- compiled NestJS application code and production dependencies;
- the simulation worker-thread entry;
- PDF.js/PDFKit runtime files, fonts, and other dynamically loaded assets;
- the exact backend commit, API contract, schema compatibility, versions, and checksums;
- license inventory, vulnerability review, SBOM, and third-party notices.

The frontend staging tool does not create that executable and does not prove those properties. It only validates basic executable shape, copies an already-reviewed input into Tauri's required target-triple path, and binds the staged bytes to a local SHA-256 receipt.

## Stage and verify

Use an exact Tauri/Rust target triple. For the planned Windows x64 pilot this is normally `x86_64-pc-windows-msvc`; verify it from the approved Rust toolchain rather than assuming it for another machine or architecture.

```powershell
$env:REGUSIM_TARGET_TRIPLE = 'x86_64-pc-windows-msvc'
pnpm sidecar:stage -- --source 'D:\approved-input\regusim-local-api.exe' --target $env:REGUSIM_TARGET_TRIPLE
pnpm sidecar:preflight -- --target $env:REGUSIM_TARGET_TRIPLE
pnpm sidecar:test
```

The staged files are placed under `src-tauri/binaries/` and ignored by Git:

```text
regusim-local-api-x86_64-pc-windows-msvc.exe
regusim-local-api-x86_64-pc-windows-msvc.exe.receipt.json
```

The preflight fails when the executable or receipt is absent, the target does not match, the file is empty/symlinked, a Windows file lacks an `MZ` header, or bytes/size differ from the receipt. If the approved input changes, stage it again using `--force` and retain the old/new hashes in the controlled build record.

The receipt is ignored by Git and explicitly marked `releaseEvidence: false`. It is neither an Authenticode signature nor proof of origin, malware safety, license approval, SBOM reconciliation, or legal approval.

## Build behavior

`pnpm tauri build` invokes `pnpm desktop:before-build`. This runs the sidecar preflight before the Vite production build, so a missing sidecar fails with an actionable path instead of producing an installer without its local API.

The Windows bundle uses Tauri's `offlineInstaller` WebView2 mode. The resulting installer can provision WebView2 without network access, but the build runner may still need an approved/pre-cached Microsoft offline installer. Record and reconcile that component's source, version, checksum, signer, license/redistribution terms, and SBOM relationship. Do not describe the installer as offline-tested until installation and the complete workflow pass on a disconnected clean reference device.

Tauri expects target-triple sidecars as documented in [Embedding External Binaries](https://v2.tauri.app/develop/sidecar/). Its Windows WebView modes and offline tradeoffs are documented in [Windows Installer](https://v2.tauri.app/distribute/windows-installer/#webview2-installation-options).

## Runtime bootstrap boundary

For release builds the shell:

- ignores `REGUSIM_LOCAL_API_BIN` and unmanaged external-session overrides; those escape hatches are compiled only in debug builds;
- generates a fresh 256-bit token and passes it through process environment, not command-line arguments;
- binds the managed backend to `127.0.0.1` and supplies only the production Tauri origin (`http://tauri.localhost` on Windows);
- probes authenticated `GET /runtime` twice and requires production mode, loopback/token security flags, and API contract `2026-07-14.v1` before exposing the session to React.

Changing the backend API contract requires an intentional update to the frontend wire snapshot and the Rust readiness constant, followed by paired-repository tests. A listening TCP port alone is never readiness evidence.

## Rust and configuration checks still required

Run these only after the approved Rust/MSVC toolchain is available. Do not mark them complete from this document:

```powershell
cargo fmt --manifest-path src-tauri\Cargo.toml -- --check
cargo clippy --locked --manifest-path src-tauri\Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path src-tauri\Cargo.toml
cargo metadata --locked --format-version 1 --manifest-path src-tauri\Cargo.toml
pnpm tauri build --target x86_64-pc-windows-msvc
```

`--locked` requires a reviewed `src-tauri/Cargo.lock`. Generate and commit that lockfile only from the approved toolchain/dependency workflow, then reconcile every crate to the Cargo SBOM and notices. Never bypass the missing lock with an unlocked release build.

## Packaged acceptance gate

Before calling any artifact a pilot candidate, retain evidence for all of the following:

1. clean checkout and frozen frontend/backend commit IDs;
2. exact Node, pnpm, Rust, Cargo, Tauri CLI, MSVC, Windows SDK, SQLite, and WebView2 versions;
3. sidecar and installer hashes reconciled to the release manifest and SBOM;
4. install, first run, sidecar startup, authenticated contract readiness, normal shutdown, crash/reopen, upgrade/migration, repair/uninstall, and recovery;
5. complete real FE-to-BE workflow, portable export/backup/restore, and persistent entity chat;
6. disconnected install and no-egress observation covering shell, WebView, sidecar, Ollama/model runtime, crash reporting, and updater behavior;
7. platform signature verification from the destination/reference machine;
8. legal, dependency/model, institutional security/privacy, domain, and usability sign-off.

If any required executable, lockfile, toolchain, signature, or evidence is unavailable, stop at **unsigned development source/candidate** and keep the corresponding release gate open.
