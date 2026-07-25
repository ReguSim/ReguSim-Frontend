import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DemoReguSimApi } from '../api/DemoReguSimApi';
import { DEMO_PROJECT_ID } from '../api/demoFixtures';
import { ReguSimProvider } from '../app/ReguSimProvider';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { ReportPage } from './ReportPage';

describe('ReportPage', () => {
  afterEach(cleanup);

  it('offers the ready-to-download RIA PDF from the RIA workspace menu', async () => {
    render(
      <ReguSimProvider api={new DemoReguSimApi()}>
        <MemoryRouter initialEntries={[`/projects/${DEMO_PROJECT_ID}/analyst-report`]}>
          <Routes>
            <Route path="/projects/:projectId" element={<WorkspaceLayout />}>
              <Route path="analyst-report" element={<ReportPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ReguSimProvider>,
    );

    const download = await screen.findByRole('link', { name: 'Unduh RIA PDF' });
    expect(download).toHaveAttribute('href', '/ReguSim-Impact-Brief-2026.pdf');
    expect(download).toHaveAttribute('download', 'ReguSim-Impact-Brief-2026.pdf');
  });
});
