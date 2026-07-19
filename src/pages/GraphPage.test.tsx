import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DEMO_PROJECT_ID } from '../api/demoFixtures';
import { DemoReguSimApi } from '../api/DemoReguSimApi';
import { ReguSimProvider } from '../app/ReguSimProvider';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { GraphPage } from './GraphPage';

function renderGraph(api: DemoReguSimApi, projectId: string) {
  return render(
    <ReguSimProvider api={api}>
      <MemoryRouter initialEntries={[`/projects/${projectId}/graph`]}>
        <Routes>
          <Route path="/projects/:projectId" element={<WorkspaceLayout />}>
            <Route path="graph" element={<GraphPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ReguSimProvider>,
  );
}

describe('GraphPage', () => {
  afterEach(cleanup);

  it('shows a bound baseline and lets the analyst inspect node provenance', async () => {
    const user = userEvent.setup();
    renderGraph(new DemoReguSimApi(), DEMO_PROJECT_ID);

    expect(await screen.findByRole('heading', { name: 'Entity Relationship Map' })).toBeInTheDocument();
    expect((await screen.findAllByText('ReguSim Indonesia Finance Starter Baseline')).length).toBeGreaterThan(0);
    expect(screen.getByText(/Lexical siap/)).toBeInTheDocument();
    expect(screen.getByText(/semantic belum dibangun/)).toBeInTheDocument();
    expect(screen.getByText(/bukan corpus regulasi resmi/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Bangun index semantic' }));
    expect(await screen.findByRole('button', { name: 'Index semantic berjalan' })).toBeDisabled();

    await user.click(await screen.findByRole('button', { name: 'Node Regulator sektor keuangan' }));
    let detail: HTMLElement | undefined;
    await waitFor(() => {
      detail = screen.getByRole('complementary', { name: 'Detail Regulator sektor keuangan' });
      expect(detail).toBeInTheDocument();
    });
    expect(within(detail!).getByText('Baseline')).toBeInTheDocument();
    expect(within(detail!).getByText(/Passage sumber/)).toBeInTheDocument();
    expect(within(detail!).getByText(/bukan corpus regulasi resmi/)).toBeInTheDocument();
  });

  it('makes the baseline graph available before any project document is uploaded', async () => {
    const api = new DemoReguSimApi();
    const project = await api.createProject({
      name: 'Proyek tanpa upload',
      policyQuestion: 'Apa dampak regulasi baru?',
      classification: 'public',
      retentionDays: null,
    });

    renderGraph(api, project.id);

    expect(await screen.findByRole('heading', { name: 'Entity Relationship Map' })).toBeInTheDocument();
    expect((await screen.findAllByText('ReguSim Indonesia Finance Starter Baseline')).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Impor regulasi baru' })).toBeInTheDocument();
    expect(screen.getByText(/Belum ada usulan dari context tambahan/)).toBeInTheDocument();
  });

  it('exposes explicit review controls for context and focus-regulation proposals', async () => {
    const api = new DemoReguSimApi();
    const project = await api.createProject({
      name: 'Review proposal',
      policyQuestion: 'Apa dampak regulasi baru?',
      classification: 'public',
      retentionDays: null,
    });
    const metadata = {
      title: 'Dokumen uji', issuer: 'Instansi', documentType: 'regulation' as const,
      status: 'official' as const, version: '1', language: 'id',
    };
    await api.importDocuments(project.id, [
      { file: new File(['focus'], 'focus.md'), metadata, role: 'focus_regulation' },
      { file: new File(['context'], 'context.md'), metadata, role: 'context' },
    ]);

    renderGraph(api, project.id);

    expect(await screen.findByRole('button', { name: 'Setujui overlay' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Setujui delta' })).toBeInTheDocument();
  });
});
