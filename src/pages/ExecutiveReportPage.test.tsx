import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DEMO_PROJECT_ID } from '../api/demoFixtures';
import { DemoReguSimApi } from '../api/DemoReguSimApi';
import { ReguSimProvider } from '../app/ReguSimProvider';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { ExecutiveReportPage } from './ExecutiveReportPage';

describe('ExecutiveReportPage', () => {
  afterEach(cleanup);

  it('keeps the executive summary concise and exposes a verified RIA PDF download', async () => {
    const user = userEvent.setup();
    render(
      <ReguSimProvider api={new DemoReguSimApi()}>
        <MemoryRouter initialEntries={[`/projects/${DEMO_PROJECT_ID}/report`]}>
          <Routes>
            <Route path="/projects/:projectId" element={<WorkspaceLayout />}>
              <Route path="report" element={<ExecutiveReportPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ReguSimProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Apa yang perlu ditinjau dari regulasi ini?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unduh Impact Brief PDF' }));
    expect(await screen.findByText(/Impact Brief telah disiapkan/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Unduh file PDF' })).toHaveAttribute('href', '/ReguSim-Impact-Brief-2026.pdf');
    await user.click(screen.getByRole('tab', { name: 'Respons per entitas' }));
    expect(screen.getByRole('heading', { name: 'Respons per entitas' })).toBeVisible();
  });
});
