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
  await expect(page.getByRole('heading', { name: 'Dokumen sumber' })).toBeVisible();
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

  await page.screenshot({ path: 'test-results/demo-workspace.png', fullPage: true });
  expect(pageErrors).toEqual([]);
});
