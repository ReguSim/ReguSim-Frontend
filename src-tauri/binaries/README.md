# Staged sidecar directory

Tauri expects a verified backend executable here using its target-triple naming convention:

```text
regusim-local-api-<target-triple>[.exe]
```

Do not copy or rename a binary manually. Use `pnpm sidecar:stage`; the command records a local checksum receipt, and `pnpm sidecar:preflight` verifies both immediately before the desktop web build. Staged binaries and receipts are ignored by Git.

This directory intentionally contains no executable. A source checkout is not a packaged desktop artifact, and the local staging receipt is not a signature, SBOM, legal approval, or release manifest.
