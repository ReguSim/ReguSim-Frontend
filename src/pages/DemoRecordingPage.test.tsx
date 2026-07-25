import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DemoReguSimApi } from '../api/DemoReguSimApi';
import { ReguSimProvider } from '../app/ReguSimProvider';
import { DemoRecordingPage } from './DemoRecordingPage';

describe('DemoRecordingPage', () => {
  afterEach(cleanup);

  it('offers a stable storyboard and a non-persisting project-setup preview', async () => {
    render(
      <ReguSimProvider api={new DemoReguSimApi()}>
        <MemoryRouter initialEntries={['/showcase']}>
          <Routes>
            <Route path="/showcase" element={<DemoRecordingPage />} />
          </Routes>
        </MemoryRouter>
      </ReguSimProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'ReguSim siap dipresentasikan.' })).toBeVisible();
    expect(screen.getByText(/keluaran model untuk kebutuhan review/i)).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Siapkan proyek dalam satu layar' })).toBeVisible();
    expect(screen.getByText(/tidak membuat atau menyimpan proyek baru/i)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Lihat Entity Graph' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Quick Simulation' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Ringkasan eksekutif' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Peta hubungan entitas' })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'Alur presentasi 45 detik' })).toBeVisible();
  });
});
