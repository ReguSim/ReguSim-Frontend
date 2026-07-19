import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DEMO_PROJECT_ID } from '../api/demoFixtures';
import { DemoReguSimApi } from '../api/DemoReguSimApi';
import { ReguSimProvider } from '../app/ReguSimProvider';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { QuickSimulationPage } from './QuickSimulationPage';

describe('QuickSimulationPage', () => {
  afterEach(cleanup);

  it('shows a concise Indonesian pre-flight without compiler, snapshot, or assignment controls', async () => {
    render(
      <ReguSimProvider api={new DemoReguSimApi()}>
        <MemoryRouter initialEntries={[`/projects/${DEMO_PROJECT_ID}/quick`]}>
          <Routes>
            <Route path="/projects/:projectId" element={<WorkspaceLayout />}>
              <Route path="quick" element={<QuickSimulationPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ReguSimProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Simulasi siap' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Jalankan 200 run' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Buka detail analis' })).toBeVisible();
    expect(screen.getByText('Pilih kedalaman analisis')).toBeVisible();
    expect(screen.getAllByRole('button', { name: /Cakupan tinggi/ })[0]).toBeVisible();
    expect(screen.getByText(/tidak menjamin seluruh edge case dunia nyata/)).toBeVisible();
    expect(screen.queryByText(/compiler candidate/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/evidence snapshot/i)).not.toBeInTheDocument();
  });
});
