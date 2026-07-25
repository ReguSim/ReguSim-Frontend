import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DEMO_PROJECT_ID } from '../api/demoFixtures';
import { DemoReguSimApi } from '../api/DemoReguSimApi';
import { ReguSimProvider } from '../app/ReguSimProvider';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { ImpactResponsePage } from './ImpactResponsePage';

describe('ImpactResponsePage', () => {
  afterEach(cleanup);

  it('explains an entity role, modeled response, and review actions without claiming an official response', async () => {
    const user = userEvent.setup();
    render(
      <ReguSimProvider api={new DemoReguSimApi()}>
        <MemoryRouter initialEntries={[`/projects/${DEMO_PROJECT_ID}/impact`]}>
          <Routes>
            <Route path="/projects/:projectId" element={<WorkspaceLayout />}>
              <Route path="impact" element={<ImpactResponsePage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ReguSimProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Siapa yang terdampak, dan kenapa?' })).toBeInTheDocument();
    expect(screen.getAllByText(/bukan tanggapan resmi/i).length).toBeGreaterThan(0);

    const provider = screen.getByRole('button', { name: /Bank Digital Nusantara/i });
    await user.click(provider);

    const detail = screen.getByRole('heading', { name: 'Bank Digital Nusantara' }).closest('main');
    expect(detail).not.toBeNull();
    expect(within(detail!).getByText(/Entitas ini berperan sebagai/)).toBeInTheDocument();
    expect(within(detail!).getByText(/Apa yang perlu dilakukan berikutnya/)).toBeInTheDocument();
    expect(within(detail!).getByText(/Posisi simulasi/)).toBeInTheDocument();
    expect(within(detail!).getByText(/aturan fokus mewajibkan laporan dalam 24 jam/i)).toBeInTheDocument();
    expect(within(detail!).getByText(/Aturan entitas \/ baseline/)).toBeInTheDocument();
    expect(within(detail!).getByText('Tenggat pelaporan berbeda')).toBeInTheDocument();
    expect(within(detail!).getByRole('heading', { name: /Evidence passage/i })).toBeInTheDocument();
    expect(within(detail!).getAllByText('Aturan baru / fokus').length).toBeGreaterThan(0);
    expect(within(detail!).getAllByText('Aturan baseline pembanding').length).toBeGreaterThan(0);
    expect(within(detail!).queryByText('reporting duplication or inconsistency')).not.toBeInTheDocument();
  });
});
