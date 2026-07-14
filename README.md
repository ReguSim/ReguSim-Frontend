# ReguSim NewGen Frontend

Desktop user interface for the ReguSim NewGen B2G regulatory-response simulator.

This repository contains the React, Vite, TypeScript, and Tauri application. It is an independent implementation governed by the product specification in `NEWGEN.md`; it does not contain code, prompts, schemas, tests, or assets copied from the previous AGPL codebase.

Development happens on the `dev` branch. Release-ready changes are promoted to `main` after verification.

## Product boundary

The interface is intentionally B2G-only. It supports a single local analyst workflow: project and document intake, compiler review, stakeholder and relationship review, one active scenario, deterministic simulation with Monte Carlo, evidence-linked results/RIA, persistent entity chat, and controlled local artifacts. It does not expose B2B/B2C modes, multi-user/RBAC, A/B comparison, or a multi-entity townhall.

Simulation output is decision support, not a prediction of real public behavior, legal advice, or an autonomous policy decision.

## Prerequisites

- Node.js 22.13 or newer;
- pnpm 10 or newer;
- the paired `regusim-newgen-backend` repository;
- Rust stable plus the Windows MSVC build tools only when building the Tauri shell;
- WebView2 on the Windows pilot machine.

## Browser development

1. Install dependencies with `pnpm install --frozen-lockfile`.
2. Copy `.env.example` to `.env.local`.
3. Start the backend on the origin configured in `.env.local`, using the exact same local development token.
4. Run `pnpm dev` and open `http://127.0.0.1:1420`.

Use `VITE_API_MODE=demo` only for a clearly labelled synthetic UI walkthrough. It does not prove backend E2E readiness.

## Verification

Development snapshot on 14 July 2026: 5 files/24 unit tests, TypeScript, full ESLint, Vite production build, and 3/3 sidecar-staging tests passed. A separate real HTTP integration passed through `HttpReguSimApi → Nest/Fastify → SQLite`, then restarted the production backend and reopened the persisted project. Demo and real-stack Playwright specs are discoverable, but their browser execution and packaged Tauri E2E remain open gates. The paired evidence record is `../backend/docs/quality/VERIFICATION_2026-07-14.md`.

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm test:integration:real # HTTP adapter -> Nest/Fastify -> restart -> SQLite
pnpm build
pnpm test:e2e       # fail-closed shell and labelled demo walkthrough
pnpm test:e2e:real  # React -> HTTP adapter -> Nest/Fastify -> temporary SQLite
```

The real integration and browser-stack tests require a current `../backend/dist/main.js`; run the backend repository's `pnpm build` first. Their launchers create isolated temporary data directories and start the backend in production mode on loopback with dedicated session tokens. The integration test also restarts the backend and proves the HTTP adapter can reopen the same SQLite project. Temporary data is removed when each test exits, and neither test enables the demo API.

`pnpm tauri build` additionally needs Rust/MSVC and a verified, target-triple `regusim-local-api` sidecar. This source checkout intentionally contains no executable. Use `pnpm sidecar:stage`, `pnpm sidecar:preflight`, and the controlled procedure in `docs/release/DESKTOP_PACKAGING.md`; Tauri repeats the preflight automatically before its frontend build.

A production pilot artifact also needs the paired frontend/backend commit IDs, a committed/reviewed Cargo lockfile, an SBOM, third-party notices, checksums, platform code signing, packaged offline E2E, and the external legal/domain/usability release gates. A local staging receipt is not release evidence. Signing keys and model weights must never be committed here.

## Local session lifecycle

Tauri creates a fresh 256-bit session token, selects a loopback port, starts the sidecar with `NODE_ENV=production`, and stores project data under the OS application-data directory. Before exposing the session to React, it requires two stable authenticated `GET /runtime` responses with the expected production, security, telemetry, and API-contract values. It then terminates the child process when the desktop application exits. The token is an ephemeral local API control—not an account, login, or RBAC mechanism.
