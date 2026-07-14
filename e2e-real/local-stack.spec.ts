import { expect, test } from '@playwright/test';

test('persists project and regulatory document through React, HTTP, Nest, and SQLite', async ({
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

  const projectCard = page.getByRole('heading', { name: 'E2E Kebijakan Pelaporan' });
  await expect(projectCard).toBeVisible();
  await projectCard.locator('..').locator('..').getByRole('link', { name: 'Buka proyek' }).click();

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

  expect(pageErrors).toEqual([]);
});
