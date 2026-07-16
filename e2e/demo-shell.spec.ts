import { expect, test } from '@playwright/test';

test('fails closed, labels synthetic data, and navigates the B2G workflow', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'ReguSim belum dapat terhubung.' })).toBeVisible();
  await expect(page.getByText('Mode demonstrasi hanya untuk mengevaluasi')).toBeVisible();
  await page.getByRole('button', { name: 'Buka data demonstrasi' }).click();

  await expect(page.getByRole('heading', { name: 'Selamat datang kembali.' })).toBeVisible();
  await expect(page.getByLabel('Mode demonstrasi')).toContainText('data sintetis demonstrasi');
  await expect(page.getByText('telemetry nonaktif')).toBeVisible();

  await page.getByRole('link', { name: 'Buka proyek' }).click();
  await expect(page.getByRole('heading', { name: 'Graph & sumber' })).toBeVisible();
  await expect(page.getByText('ReguSim Indonesia Finance Starter Baseline', { exact: true })).toBeVisible();
  await expect(page.getByText(/semantic dibangun saat model embedding tersedia/)).toBeVisible();
  await page.getByRole('link', { name: 'Dokumen' }).click();
  await expect(page.getByRole('heading', { name: 'Dokumen sumber' })).toBeVisible();
  await expect(page.getByText(/bukan corpus regulasi resmi/)).toBeVisible();
  await expect(page.getByText('Scenario exploration, bukan prediksi')).toBeVisible();

  await page.getByRole('link', { name: 'Review compiler' }).click();
  await expect(page.getByRole('heading', { name: 'Review regulatory compiler' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Bekukan evidence|Snapshot/ })).toBeVisible();

  await page.getByRole('link', { name: 'Stakeholder' }).click();
  await expect(page.getByRole('heading', { name: 'Stakeholder & relasi' })).toBeVisible();

  await page.getByRole('link', { name: 'Skenario' }).click();
  await expect(page.getByRole('heading', { name: 'Skenario & asumsi' })).toBeVisible();

  await page.getByRole('link', { name: 'Simulasi', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Jalankan simulasi' })).toBeVisible();
  await expect(page.getByText('Frekuensi simulasi bukan probabilitas dunia nyata.')).toBeVisible();

  await page.getByRole('link', { name: 'Hasil & trace' }).click();
  await expect(page.getByRole('heading', { name: 'Hasil & transition trace' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sensitivity satu-faktor-pada-satu-waktu' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Timeline event snapshot' })).toBeVisible();
  await expect(page.getByText('Seed 24082243')).toBeVisible();
  expect(await page.evaluate<boolean>('document.documentElement.scrollWidth <= document.documentElement.clientWidth')).toBe(true);

  await page.getByRole('link', { name: 'Draft RIA' }).click();
  await expect(page.getByRole('heading', { name: 'Draft Regulatory Impact Analysis' })).toBeVisible();
  await expect(page.getByLabel('Legenda kategori klaim')).toBeVisible();
  await page.getByRole('button', { name: 'Ekspor Markdown' }).click();
  await expect(page.getByText('ReguSim-RIA-demo.md', { exact: true })).toBeVisible();
  expect(await page.evaluate<boolean>('document.documentElement.scrollWidth <= document.documentElement.clientWidth')).toBe(true);

  await page.getByRole('link', { name: 'Entity chat' }).click();
  await expect(page.getByRole('heading', { name: 'Entity chat' })).toBeVisible();
  await expect(page.getByText('Bukan pernyataan institusi nyata.')).toBeVisible();
  await page.getByLabel('Pertanyaan untuk entity chat').fill('Mengapa stakeholder dapat terlambat?');
  await page.getByRole('button', { name: 'Kirim' }).click();
  await expect(page.getByText(/keterlambatan paling sering terkait akses log/)).toBeVisible();
  expect(await page.evaluate<boolean>('document.documentElement.scrollWidth <= document.documentElement.clientWidth')).toBe(true);

  await page.getByRole('link', { name: 'Riwayat audit' }).click();
  await expect(page.getByRole('heading', { name: 'Operations & audit' })).toBeVisible();
  await page.getByRole('button', { name: 'Buat backup' }).click();
  await expect(page.getByText(/Backup ID backup_project-demo-insiden/)).toBeVisible();
  await page.getByRole('checkbox', { name: 'Sertakan isi dokumen untuk debugging parser' }).check();
  const diagnosticButton = page.getByRole('button', { name: 'Buat diagnostic bundle' });
  await expect(diagnosticButton).toBeDisabled();
  await page.getByRole('checkbox', { name: /Saya memahami isi dokumen/ }).check();
  await expect(diagnosticButton).toBeEnabled();
  await diagnosticButton.click();
  await expect(page.getByText('Termasuk isi dokumen · periksa sebelum berbagi')).toBeVisible();
  expect(await page.evaluate<boolean>('document.documentElement.scrollWidth <= document.documentElement.clientWidth')).toBe(true);

  await page.screenshot({ path: 'test-results/demo-workspace.png', fullPage: true });
  expect(pageErrors).toEqual([]);
});
