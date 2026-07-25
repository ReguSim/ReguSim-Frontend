# ReguSim NewGen Frontend

Frontend desktop untuk **ReguSim NewGen**, workspace decision-support B2G yang membantu analis pemerintah mengeksplorasi respons stakeholder terhadap rancangan kebijakan. Repository ini berisi aplikasi React, Vite, TypeScript, dan shell Tauri 2.

Implementasi ini dibuat secara independen berdasarkan spesifikasi produk `NEWGEN.md`. Repository ini tidak menggunakan kode, prompt, skema, pengujian, atau aset dari codebase AGPL sebelumnya.

> **Status:** source MVP untuk pengembangan dan verifikasi lokal. Repository ini belum merupakan installer desktop yang telah ditandatangani atau rilis production-ready.

## Batas produk

Antarmuka saat ini hanya melayani alur kerja B2G:

1. membuat project yang langsung terikat pada baseline graph/context-pack versioned;
2. membuka Graph dan evidence lexical tanpa mengunggah regulasi lama;
3. mengimpor regulasi baru sebagai `focus_regulation`, atau dokumen opsional sebagai `context/evidence`;
4. meninjau provenance, graph change set, conflict, dan policy delta sebelum snapshot dibekukan;
5. memeriksa stakeholder, relasi, kewajiban, assignment, serta asumsi;
6. menjalankan satu skenario simulasi deterministik dengan analisis Monte Carlo;
7. menelusuri hasil, persisted/regenerable event trace, reaksi entitas, dan RIA berbasis evidence;
8. melakukan entity chat dengan history persisten; dan
9. mengekspor artifact serta mengelola audit, diagnosis, backup, dan restore lokal.

Baseline bawaan adalah starter template ber-confidence rendah, bukan corpus regulasi nasional lengkap atau nasihat hukum. Graph UI menampilkan asal setiap elemen (`Baseline`, `Project Context`, `Focus Regulation`, atau `Project Overlay`), review status, diff, serta passage provenance agar batas tersebut dapat diaudit.

MVP ini tidak menyediakan mode B2B/B2C, multi-user atau RBAC, perbandingan skenario A/B, maupun virtual townhall multi-entitas. Hasil ReguSim adalah bahan eksplorasi skenario, bukan prediksi pasti perilaku masyarakat, nasihat hukum, atau keputusan kebijakan otomatis.

## Arsitektur runtime

```text
Browser development                    Desktop runtime
.env.local                             Tauri 2 shell
    |                                      |
    | token development                    | token sesi acak
    +---------------+  +-------------------+
                    v  v
             React + HttpReguSimApi
                       |
                       | HTTP terautentikasi di loopback
                       v
             NestJS/Fastify local API
                       |
                       +-- versioned baseline graph + lexical evidence
                       +-- SQLite/project overlay + policy delta
                       +-- persistent local vector index
                       +-- simulation engine
                       +-- Ollama lokal (opsional)
```

Pada browser development, origin dan token backend dibaca dari `.env.local`. Pada desktop production, Tauri memilih port loopback, membuat token sesi ephemeral, menjalankan sidecar, lalu memverifikasi endpoint `/runtime` sebelum React dapat mengakses API. Frontend tidak mengakses Ollama atau database secara langsung.

## Prasyarat

Untuk development berbasis browser:

- Windows PowerShell;
- Node.js `>=22.13.0`;
- pnpm `11.7.0`, sesuai `packageManager` di `package.json`; dan
- repository backend pasangan di `..\backend`.

Tambahan untuk menjalankan shell Tauri:

- Rust stable dan Cargo;
- Microsoft C++ Build Tools/MSVC serta Windows SDK; dan
- Microsoft Edge WebView2.

Periksa toolchain Node:

```powershell
node --version
pnpm --version
```

Jika `corepack enable` gagal dengan `EPERM` karena Node berada di `C:\Program Files\nodejs`, tidak perlu mengubah permission folder tersebut. Jalankan pnpm melalui Corepack:

```powershell
corepack pnpm@11.7.0 --version
corepack pnpm@11.7.0 install --frozen-lockfile
```

Semua contoh `pnpm <command>` di bawah dapat diganti menjadi `corepack pnpm@11.7.0 <command>`.

## Setup bersih

```powershell
cd C:\Users\kite\Documents\ReguSim\regusim-newgen\frontend
git switch dev
pnpm install --frozen-lockfile
Copy-Item .env.example .env.local
```

Jangan commit `.env.local`, token, dokumen pengguna, data runtime, model, atau signing key. File environment lokal sudah diabaikan melalui `.gitignore`.

## Menjalankan browser dengan backend nyata

Gunakan dua terminal. Token pada backend dan frontend harus sama persis.

### Terminal 1 — backend

```powershell
cd C:\Users\kite\Documents\ReguSim\regusim-newgen\backend
pnpm install --frozen-lockfile

$env:NODE_ENV = 'development'
$env:REGUSIM_LOCAL_TOKEN = 'regusim-local-development-token-ganti-ini'
$env:REGUSIM_HOST = '127.0.0.1'
$env:REGUSIM_PORT = '43123'
$env:REGUSIM_DATA_DIR = (Join-Path $PWD 'runtime-data')
$env:REGUSIM_ALLOWED_ORIGINS = 'http://127.0.0.1:1420'

pnpm dev
```

Backend development memerlukan `REGUSIM_LOCAL_TOKEN` minimal 16 karakter. Ollama tidak wajib untuk membuka aplikasi; tanpa model lokal, kapabilitas model/embedding ditampilkan dalam kondisi degraded sesuai respons backend.

### Terminal 2 — frontend

Isi `.env.local` dengan nilai berikut:

```dotenv
VITE_LOCAL_API_ORIGIN=http://127.0.0.1:43123
VITE_LOCAL_API_TOKEN=regusim-local-development-token-ganti-ini
VITE_API_MODE=
```

Kemudian jalankan:

```powershell
cd C:\Users\kite\Documents\ReguSim\regusim-newgen\frontend
pnpm dev
```

Buka [http://127.0.0.1:1420](http://127.0.0.1:1420). Vite memakai port tetap `1420`; startup akan gagal bila port tersebut sedang digunakan agar origin yang diizinkan tidak berubah diam-diam.

## Mode demo sintetis

Untuk meninjau tata letak tanpa backend, ubah `.env.local`:

```dotenv
VITE_LOCAL_API_ORIGIN=http://127.0.0.1:43123
VITE_LOCAL_API_TOKEN=
VITE_API_MODE=demo
```

Lalu jalankan `pnpm dev`. Mode demo diberi label sebagai data sintetis dan tidak menyediakan bukti persistence, simulasi nyata, integrasi backend, atau kesiapan E2E. Jangan gunakan mode ini untuk analisis kebijakan atau acceptance test.

Untuk rekaman video, buka langsung [http://127.0.0.1:1420/#/showcase](http://127.0.0.1:1420/#/showcase). Rute tersebut langsung memakai fixture sintetis, jadi tetap dapat dibuka tanpa backend dan tanpa mengubah `.env.local`. Halaman **Scenario Briefing** menyediakan tiga scene yang stabil: Quick Simulation, ringkasan eksekutif, dan peta hubungan entitas.

## Flow revisi yang perlu diuji

1. Buat project baru; aplikasi otomatis membuka halaman **Graph & sumber**.
2. Pastikan baseline binding, node/edge starter, dan status evidence lexical terlihat sebelum upload.
3. Buka **Dokumen**, lalu upload hanya regulasi baru dengan role default **Regulasi fokus**.
4. Jalankan compiler, lalu review policy delta pada halaman Graph. Context/evidence tambahan memakai review change-set terpisah.
5. Scenario dan tombol run tetap diblokir sampai focus regulation siap, policy delta disetujui, dan source composition dapat dibekukan.
6. Setelah simulasi, manifest dan report harus menampilkan baseline, approved overlay/delta, graph snapshot hash, model, serta seed yang digunakan.

Semantic retrieval tidak diklaim siap hanya karena graph terlihat. Lexical baseline tersedia langsung; semantic ANN mengikuti ketersediaan model embedding lokal dan digest/index yang terverifikasi.

## Variabel environment frontend

| Variabel | Wajib | Nilai/default | Keterangan |
| --- | --- | --- | --- |
| `VITE_LOCAL_API_ORIGIN` | Ya, browser real-backend | `http://127.0.0.1:43123` | Origin API lokal tanpa path tambahan. |
| `VITE_LOCAL_API_TOKEN` | Ya, browser real-backend | kosong | Harus sama dengan `REGUSIM_LOCAL_TOKEN` milik backend development. |
| `VITE_API_MODE` | Tidak | kosong | Kosong untuk API nyata; isi `demo` hanya untuk walkthrough sintetis. |

Variable `VITE_*` tertanam dalam bundle Vite. Karena itu token browser hanya untuk development lokal dan tidak boleh dipakai sebagai credential production. Tauri production memperoleh sesi dari command Rust, bukan dari `VITE_LOCAL_API_TOKEN`.

## Pengujian dan quality checks

Jalankan pemeriksaan frontend:

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm sidecar:test
```

Perintah yang tersedia:

| Perintah | Tujuan |
| --- | --- |
| `pnpm dev` | Menjalankan Vite development server pada `127.0.0.1:1420`. |
| `pnpm typecheck` | Memeriksa project TypeScript tanpa menjalankan aplikasi. |
| `pnpm lint` | Menjalankan ESLint dengan zero-warning policy. |
| `pnpm test` | Menjalankan unit/component tests sekali. |
| `pnpm test:watch` | Menjalankan Vitest dalam watch mode. |
| `pnpm test:coverage` | Menghasilkan laporan coverage Vitest. |
| `pnpm build` | Type-check dan membuat bundle Vite tanpa source map. |
| `pnpm test:integration:real` | Menguji HTTP adapter hingga NestJS/Fastify/SQLite, termasuk restart dan reopen. |
| `pnpm test:e2e` | Menjalankan browser test untuk fail-closed shell dan walkthrough demo berlabel. |
| `pnpm test:e2e:real` | Menjalankan browser test React ke local API nyata. |
| `pnpm sidecar:test` | Menguji tool staging/preflight sidecar. |

Real integration dan real browser test memerlukan backend production build yang mutakhir:

```powershell
cd C:\Users\kite\Documents\ReguSim\regusim-newgen\backend
pnpm build

cd ..\frontend
pnpm test:integration:real
pnpm test:e2e:real
```

Launcher pengujian menggunakan data directory dan token sementara. Berhasilnya source/integration test tidak sama dengan kelulusan packaged-desktop, clean-machine, offline, security, atau domain acceptance test. Bukti verifikasi terakhir disimpan di `..\backend\docs\quality\VERIFICATION_2026-07-16.md`.

## Menjalankan Tauri development

Jalur berikut memakai backend development eksternal agar shell debug tidak membutuhkan executable sidecar. Rust/MSVC tetap diperlukan.

### Terminal 1 — backend eksternal

```powershell
cd C:\Users\kite\Documents\ReguSim\regusim-newgen\backend

$env:NODE_ENV = 'development'
$env:REGUSIM_LOCAL_TOKEN = 'regusim-tauri-development-token-minimal-32-karakter'
$env:REGUSIM_HOST = '127.0.0.1'
$env:REGUSIM_PORT = '43123'
$env:REGUSIM_DATA_DIR = (Join-Path $PWD 'runtime-data')
$env:REGUSIM_ALLOWED_ORIGINS = 'http://127.0.0.1:1420,http://localhost:1420,http://tauri.localhost,tauri://localhost'

pnpm dev
```

### Terminal 2 — shell Tauri

```powershell
cd C:\Users\kite\Documents\ReguSim\regusim-newgen\frontend

$env:REGUSIM_LOCAL_API_ORIGIN = 'http://127.0.0.1:43123'
$env:REGUSIM_SESSION_TOKEN = 'regusim-tauri-development-token-minimal-32-karakter'

pnpm tauri dev
```

Dalam mode debug, `REGUSIM_SESSION_TOKEN` pada proses Tauri harus sama dengan `REGUSIM_LOCAL_TOKEN` pada backend eksternal dan panjangnya minimal 32 karakter. Override session eksternal ini tidak tersedia pada release build.

## Build desktop dan installer

Checkout ini sengaja tidak menyertakan `regusim-local-api.exe`. Karena `pnpm tauri build` menjalankan preflight sidecar, build desktop akan berhenti sampai executable backend yang telah direview distage untuk target Rust yang tepat.

Garis besar prosesnya:

```powershell
$env:REGUSIM_TARGET_TRIPLE = 'x86_64-pc-windows-msvc'
pnpm sidecar:stage -- --source 'D:\approved-input\regusim-local-api.exe' --target $env:REGUSIM_TARGET_TRIPLE
pnpm sidecar:preflight -- --target $env:REGUSIM_TARGET_TRIPLE
pnpm tauri build --target $env:REGUSIM_TARGET_TRIPLE
```

Perintah tersebut belum cukup untuk menyebut artifact sebagai rilis. Production pilot juga memerlukan `src-tauri/Cargo.lock` yang telah dibuat dan direview, toolchain yang disetujui, SBOM dan third-party notices, checksum, code signing, packaged E2E, pengujian offline/no-egress pada perangkat referensi, serta persetujuan legal, security, domain, dan usability.

Ikuti prosedur lengkap di [`docs/release/DESKTOP_PACKAGING.md`](docs/release/DESKTOP_PACKAGING.md). Jangan menonaktifkan preflight untuk memaksa installer dibuat.

## Struktur repository

```text
frontend/
|-- src/
|   |-- api/          # adapter API nyata/demo dan bootstrap sesi lokal
|   |-- app/          # composition aplikasi dan routing
|   |-- components/   # komponen UI reusable
|   |-- domain/       # contract/domain frontend
|   |-- layouts/      # shell dan layout halaman
|   |-- pages/        # workflow analis B2G
|   |-- styles/       # token dan stylesheet global
|   `-- test/         # test utilities
|-- src-tauri/        # shell Rust, runtime bootstrap, dan konfigurasi bundle
|-- integration/      # real HTTP integration test
|-- e2e/              # Playwright fail-closed/demo tests
|-- e2e-real/         # Playwright real-stack test
|-- scripts/          # staging dan preflight sidecar
|-- docs/release/     # prosedur packaging desktop
`-- .env.example      # template environment browser development
```

## Troubleshooting

### `corepack enable` menghasilkan `EPERM`

Instalasi Node di `C:\Program Files\nodejs` tidak writable dari terminal biasa. Gunakan `corepack pnpm@11.7.0 <command>` atau aktifkan Corepack dari PowerShell Administrator. Jangan mengambil alih permission folder Node.

### UI menampilkan backend tidak tersedia atau token tidak valid

- pastikan backend aktif di `http://127.0.0.1:43123`;
- samakan `VITE_LOCAL_API_TOKEN` dengan `REGUSIM_LOCAL_TOKEN`;
- pastikan `VITE_API_MODE` kosong; dan
- restart Vite setelah mengubah `.env.local` karena nilai `VITE_*` dibaca saat startup/build.

### Browser diblokir oleh CORS

Pastikan backend memiliki `REGUSIM_ALLOWED_ORIGINS=http://127.0.0.1:1420`. Jangan memakai wildcard origin.

### Port `1420` atau `43123` sudah digunakan

```powershell
Get-NetTCPConnection -LocalPort 1420,43123 -ErrorAction SilentlyContinue |
  Select-Object LocalAddress,LocalPort,State,OwningProcess
```

Hentikan proses yang memang Anda miliki atau pilih port backend lain, lalu ubah `REGUSIM_PORT`, `VITE_LOCAL_API_ORIGIN`, dan origin Tauri debug secara konsisten. Port frontend tetap `1420` karena Vite menggunakan `strictPort`.

### `pnpm tauri build` gagal karena sidecar atau Cargo lock tidak ada

Ini adalah fail-closed release gate yang disengaja. Gunakan backend executable yang telah direview dan prosedur packaging; jangan membuat executable placeholder atau menjalankan build release unlocked.

## Pengembangan dan lisensi

Pekerjaan harian dilakukan di branch `dev` dan dipromosikan ke `main` setelah verifikasi. Gunakan Conventional Commits dan aturan kontribusi di [`CONTRIBUTING.md`](CONTRIBUTING.md).

Status lisensi repository dijelaskan di [`LICENSE.md`](LICENSE.md). Jangan memasukkan dependency, model, atau aset pihak ketiga tanpa review lisensi dan bukti sumber yang sesuai.
