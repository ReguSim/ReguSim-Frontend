import { expect, test } from '@playwright/test';

test('runs the baseline-first focus-regulation flow through a reproducible simulation', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Selamat datang kembali.' })).toBeVisible();
  await expect(page.getByLabel('Mode demonstrasi')).toHaveCount(0);

  await page.getByRole('button', { name: 'Proyek baru' }).click();
  await page.getByLabel('Nama proyek').fill('E2E Kebijakan Pelaporan');
  await page
    .getByLabel('Pertanyaan kebijakan')
    .fill('Bagaimana kesiapan pelaporan insiden dalam 24 jam?');
  await page.getByRole('button', { name: 'Buat proyek', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Graph & sumber' })).toBeVisible();
  await expect(page.getByText('Baseline terikat', { exact: true })).toBeVisible();
  await expect(page.getByText('3 node · 2 edge', { exact: true })).toBeVisible();
  await expect(page.getByText('Belum ada regulasi fokus.')).toBeVisible();

  await page.getByRole('link', { name: 'Impor regulasi baru' }).click();
  await expect(page.getByRole('heading', { name: 'Dokumen sumber' })).toBeVisible();
  await page.getByRole('button', { name: 'Impor dokumen' }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'ketentuan-pelaporan-e2e.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(
      '# Ketentuan Pelaporan E2E\n\nPenyelenggara wajib melapor dalam waktu 24 jam.',
      'utf8',
    ),
  });
  await expect(page.getByRole('button', { name: /Regulasi fokus/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Penerbit').fill('Regulator Sintetis');
  await page.getByLabel('Status resmi').selectOption('official');
  await page.getByLabel('Versi').fill('1');
  await page.getByRole('button', { name: 'Impor 1 dokumen' }).click();

  await expect(page.getByText('Seluruh dokumen selesai diproses.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'ketentuan pelaporan e2e' })).toBeVisible();
  await expect(page.getByText('Siap', { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dokumen sumber' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'ketentuan pelaporan e2e' })).toBeVisible();
  await expect(page.getByText('Regulator Sintetis')).toBeVisible();

  await page.getByRole('link', { name: 'Graph & sumber' }).click();
  await expect(page.getByRole('heading', { name: 'Graph & sumber' })).toBeVisible();
  await expect(page.getByText('ketentuan pelaporan e2e', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Review compiler' }).click();
  await expect(page.getByRole('heading', { name: 'Review regulatory compiler' })).toBeVisible();
  await page.getByRole('button', { name: 'Jalankan compiler' }).click();
  await expect(page.getByRole('link', { name: 'Buka Graph & sumber.' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: 'Bekukan evidence' })).toBeDisabled();

  await page.getByRole('link', { name: 'Buka Graph & sumber.' }).click();
  await expect(page.getByRole('heading', { name: 'Graph & sumber' })).toBeVisible();
  const approveDeltaButton = page.getByRole('button', { name: 'Setujui delta' });
  await expect(approveDeltaButton).toBeEnabled();
  await approveDeltaButton.click();

  const baselineReadiness = page.getByLabel('Kesiapan baseline dan retrieval');
  await expect(baselineReadiness.getByText('Siap direproduksi')).toBeVisible();
  const graphSnapshotHash = await baselineReadiness
    .locator('code')
    .filter({ hasText: /^[a-f0-9]{64}$/ })
    .textContent();
  expect(graphSnapshotHash).toMatch(/^[a-f0-9]{64}$/);

  await page.getByRole('link', { name: 'Review compiler' }).click();
  const freezeEvidenceButton = page.getByRole('button', { name: 'Bekukan evidence' });
  await expect(freezeEvidenceButton).toBeEnabled();
  await freezeEvidenceButton.click();
  await expect(page.getByRole('button', { name: /^Snapshot / })).toBeVisible();

  await page.getByRole('link', { name: 'Skenario' }).click();
  await expect(page.getByRole('heading', { name: 'Skenario & asumsi' })).toBeVisible();
  await page.getByRole('button', { name: 'Buat draft skenario' }).click();
  await page.getByRole('button', { name: 'Tambah event' }).click();
  await page.getByLabel('Jenis event').selectOption('effective_date_reached');
  await page
    .getByLabel('Rationale / provenance note')
    .fill('Tanggal berlaku eksplisit untuk assignment regulasi fokus pada pengujian E2E.');
  await page.getByRole('button', { name: 'Tambahkan event' }).click();
  await expect(page.getByText('Tanggal berlaku tercapai', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Simpan versi baru' }).click();

  const validateScenarioButton = page.getByRole('button', { name: 'Validasi', exact: true });
  await expect(validateScenarioButton).toBeEnabled();
  await validateScenarioButton.click();
  const continueToSimulation = page.getByRole('link', { name: 'Lanjut ke simulasi' });
  await expect(continueToSimulation).toBeVisible();
  await continueToSimulation.click();

  await expect(page.getByRole('heading', { name: 'Jalankan simulasi' })).toBeVisible();
  const startSimulationButton = page.getByRole('button', { name: 'Mulai simulasi' });
  await expect(startSimulationButton).toBeEnabled();
  await startSimulationButton.click();

  const openResults = page.getByRole('link', { name: 'Buka hasil dan trace' });
  await expect(openResults).toBeVisible({ timeout: 30_000 });
  await openResults.click();

  await expect(page.getByRole('heading', { name: 'Hasil & transition trace' })).toBeVisible();
  const manifest = page
    .getByRole('heading', { name: 'Reproducibility manifest' })
    .locator('..')
    .locator('..')
    .locator('..');
  await expect(manifest.getByText('regusim-id-finance-baseline@1.0.1')).toBeVisible();
  await expect(manifest.getByText(graphSnapshotHash!, { exact: true })).toBeVisible();

  const approvedPolicyDeltas = manifest.getByText('Approved policy deltas').locator('..');
  await expect(approvedPolicyDeltas.getByText(/[a-f0-9-]{36}/)).toBeVisible();
  await expect(approvedPolicyDeltas.getByText('Tidak ada')).toHaveCount(0);

  expect(pageErrors).toEqual([]);
});
