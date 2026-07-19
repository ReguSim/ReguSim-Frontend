import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

test('runs the Quick Simulation flow without analyst setup steps', async ({ page }) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Selamat datang kembali.' })).toBeVisible();
  await expect(page.getByLabel('Mode demonstrasi')).toHaveCount(0);

  await page.getByRole('button', { name: 'Proyek baru' }).click();
  await page.getByLabel('Nama proyek').fill('E2E Quick Pelaporan');
  await page
    .getByLabel('Pertanyaan kebijakan')
    .fill('Bagaimana kesiapan pelaporan insiden dalam 24 jam?');
  await page.getByRole('button', { name: 'Buat proyek', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Unggah regulasi. Pahami dampaknya.' })).toBeVisible();
  await page.getByRole('button', { name: 'Unggah regulasi', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Impor dokumen sumber' })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles([
    resolve(process.cwd(), '..', 'output', 'pdf', '01-focus-regulation-draft-pelaporan-insiden-siber-2026.pdf'),
    resolve(process.cwd(), '..', 'output', 'pdf', '02-context-kesiapan-industri-pelaporan-insiden-siber-2026.pdf'),
  ]);
  await page.getByLabel('Penerbit').fill('Regulator Sintetis');
  await page.getByLabel('Status resmi').selectOption('official');
  await page.getByLabel('Versi').fill('1');
  await page.getByRole('button', { name: /02-context-kesiapan-industri/ }).click();
  await page.getByRole('button', { name: /Context \/ evidence/ }).click();
  await page.getByLabel('Penerbit').fill('Industri Sintetis');
  await page.getByLabel('Status resmi').selectOption('official');
  await page.getByLabel('Versi').fill('1');
  await page.getByRole('button', { name: 'Impor 2 dokumen' }).click();

  await expect(page.getByRole('heading', { name: 'Simulasi siap' })).toBeVisible({
    timeout: 45_000,
  });
  await expect(page.getByRole('button', { name: /Jalankan .* run/ })).toBeEnabled();
  await page.getByRole('button', { name: /Jalankan .* run/ }).click();

  await expect(page.getByRole('heading', { name: 'Jalankan simulasi' })).toBeVisible();
  const openReport = page.getByRole('link', { name: 'Buka ringkasan dampak' });
  await expect(openReport).toBeVisible({ timeout: 30_000 });
  await openReport.click();

  await expect(page.getByRole('heading', { name: 'Apa yang perlu ditinjau dari regulasi ini?' })).toBeVisible();
  await expect(page.getByText(/keluaran model.*ditinjau bersama evidence/i)).toBeVisible();
  await page.getByRole('link', { name: /Buka peta entitas/ }).click();
  await expect(page.getByRole('heading', { name: 'Entity Relationship Map' })).toBeVisible();

  expect(pageErrors).toEqual([]);
});
