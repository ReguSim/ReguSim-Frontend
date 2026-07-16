import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DemoReguSimApi } from '../api/DemoReguSimApi';
import { ReguSimProvider } from '../app/ReguSimProvider';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { ScenarioPage } from './ScenarioPage';

describe('ScenarioPage source gate', () => {
  afterEach(cleanup);

  it('blocks validation until a focus regulation policy delta is approved', async () => {
    const api = new DemoReguSimApi();
    const project = await api.createProject({
      name: 'Scenario source gate',
      policyQuestion: 'Apa dampak regulasi baru?',
      classification: 'public',
      retentionDays: null,
    });

    render(
      <ReguSimProvider api={api}>
        <MemoryRouter initialEntries={[`/projects/${project.id}/scenario`]}>
          <Routes>
            <Route path="/projects/:projectId" element={<WorkspaceLayout />}>
              <Route path="scenario" element={<ScenarioPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ReguSimProvider>,
    );

    expect(await screen.findByText(/Simulasi diblokir sampai komposisi sumber reproducible/)).toBeInTheDocument();
    expect(screen.getByText(/Regulasi fokus baru belum tersedia/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buka Graph & sumber.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Validasi' })).toBeDisabled();
  });
});
