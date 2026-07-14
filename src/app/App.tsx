import { DatabaseZap, RotateCcw, ShieldCheck } from 'lucide-react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReguSimApi } from '../api/ReguSimApi';
import { Button } from '../components/Button';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProjectHubPage } from '../pages/ProjectHubPage';
import { WorkflowPlaceholderPage } from '../pages/WorkflowPlaceholderPage';
import { ReguSimProvider } from './ReguSimProvider';
import { useReguSim } from './useReguSim';

interface AppProps {
  api?: ReguSimApi;
}

export function App({ api }: AppProps) {
  return (
    <ReguSimProvider api={api}>
      <AppContent />
    </ReguSimProvider>
  );
}

function AppContent() {
  const { initializing, error, api, retryInitialization, activateDemo } = useReguSim();

  if (initializing) {
    return (
      <main className="boot-screen" role="status">
        <span className="brand-mark" aria-hidden="true"><ShieldCheck size={24} /></span>
        <p className="eyebrow">Ruang analisis kebijakan</p>
        <h1>ReguSim NewGen</h1>
        <p>Memeriksa runtime, database, dan model lokal&hellip;</p>
      </main>
    );
  }

  if (!api && error) {
    return (
      <main className="connection-screen">
        <span className="connection-screen__icon" aria-hidden="true"><DatabaseZap size={28} /></span>
        <p className="eyebrow">Runtime lokal belum tersedia</p>
        <h1>ReguSim belum dapat terhubung.</h1>
        <p>{error}</p>
        <div className="connection-screen__actions">
          <Button variant="primary" icon={<RotateCcw size={17} />} onClick={() => void retryInitialization()}>
            Coba lagi
          </Button>
          <Button variant="secondary" onClick={() => void activateDemo()}>
            Buka data demonstrasi
          </Button>
        </div>
        <small>Mode demonstrasi hanya untuk mengevaluasi alur antarmuka dan tidak menjadi bukti E2E backend.</small>
      </main>
    );
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<ProjectHubPage />} />
        <Route path="/projects/:projectId" element={<WorkspaceLayout />}>
          <Route index element={<Navigate to="documents" replace />} />
          <Route path="documents" element={<WorkflowPlaceholderPage eyebrow="01 · Evidence intake" title="Dokumen sumber" description="Impor PDF, TXT, atau MD dan pertahankan source anchor untuk setiap passage." nextPath="compiler" nextLabel="Lanjut ke compiler" />} />
          <Route path="compiler" element={<WorkflowPlaceholderPage eyebrow="02 · Human-confirmed model" title="Review regulatory compiler" description="Periksa kandidat aktor, kewajiban, tenggat, pengecualian, dan sanksi sebelum menjadi model." nextPath="stakeholders" nextLabel="Lanjut ke stakeholder" />} />
          <Route path="stakeholders" element={<WorkflowPlaceholderPage eyebrow="03 · Stakeholder model" title="Stakeholder & relasi" description="Lengkapi kapasitas, beban, dependency, provenance, dan ketidakpastian tiap aktor." nextPath="scenario" nextLabel="Susun skenario" />} />
          <Route path="scenario" element={<WorkflowPlaceholderPage eyebrow="04 · Immutable scenario" title="Skenario & asumsi" description="Tetapkan horizon, event, rule set, seed, dan rentang asumsi sebelum validasi." nextPath="simulation" nextLabel="Validasi simulasi" />} />
          <Route path="simulation" element={<WorkflowPlaceholderPage eyebrow="05 · Deterministic batch" title="Jalankan simulasi" description="Jalankan discrete-event simulation dan Monte Carlo tanpa LLM di hot loop." />} />
          <Route path="results" element={<WorkflowPlaceholderPage eyebrow="06 · Computed output" title="Hasil & trace" description="Periksa state distribution, bottleneck, timeline, driver, dan transition trace." />} />
          <Route path="report" element={<WorkflowPlaceholderPage eyebrow="07 · Evidence-linked output" title="Draft RIA" description="Tinjau fakta, asumsi, hasil turunan, hasil simulasi, dan narasi bantuan AI secara terpisah." />} />
          <Route path="chat" element={<WorkflowPlaceholderPage eyebrow="08 · Explanation layer" title="Entity chat" description="Tanyakan alasan state dan evidence tanpa mengubah hasil simulasi yang sudah dibekukan." />} />
          <Route path="audit" element={<WorkflowPlaceholderPage eyebrow="Governance" title="Riwayat audit" description="Tinjau import, review, perubahan asumsi, run, export, backup, dan migration." />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </HashRouter>
  );
}
