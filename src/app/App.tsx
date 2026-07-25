import { lazy, Suspense } from 'react';
import { DatabaseZap, RotateCcw, ShieldCheck } from 'lucide-react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReguSimApi } from '../api/ReguSimApi';
import { Button } from '../components/Button';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { ReguSimProvider } from './ReguSimProvider';
import { useReguSim } from './useReguSim';

const CompilerPage = lazy(() => import('../pages/CompilerPage').then(({ CompilerPage }) => ({ default: CompilerPage })));
const DocumentsPage = lazy(() => import('../pages/DocumentsPage').then(({ DocumentsPage }) => ({ default: DocumentsPage })));
const DemoRecordingPage = lazy(() => import('../pages/DemoRecordingPage').then(({ DemoRecordingPage }) => ({ default: DemoRecordingPage })));
const EntityChatPage = lazy(() => import('../pages/EntityChatPage').then(({ EntityChatPage }) => ({ default: EntityChatPage })));
const ExecutiveReportPage = lazy(() => import('../pages/ExecutiveReportPage').then(({ ExecutiveReportPage }) => ({ default: ExecutiveReportPage })));
const GraphPage = lazy(() => import('../pages/GraphPage').then(({ GraphPage }) => ({ default: GraphPage })));
const ImpactResponsePage = lazy(() => import('../pages/ImpactResponsePage').then(({ ImpactResponsePage }) => ({ default: ImpactResponsePage })));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage').then(({ NotFoundPage }) => ({ default: NotFoundPage })));
const OperationsAuditPage = lazy(() => import('../pages/OperationsAuditPage').then(({ OperationsAuditPage }) => ({ default: OperationsAuditPage })));
const ProjectHubPage = lazy(() => import('../pages/ProjectHubPage').then(({ ProjectHubPage }) => ({ default: ProjectHubPage })));
const ReportPage = lazy(() => import('../pages/ReportPage').then(({ ReportPage }) => ({ default: ReportPage })));
const ResultsPage = lazy(() => import('../pages/ResultsPage').then(({ ResultsPage }) => ({ default: ResultsPage })));
const QuickSimulationPage = lazy(() => import('../pages/QuickSimulationPage').then(({ QuickSimulationPage }) => ({ default: QuickSimulationPage })));
const ScenarioPage = lazy(() => import('../pages/ScenarioPage').then(({ ScenarioPage }) => ({ default: ScenarioPage })));
const SimulationRunPage = lazy(() => import('../pages/SimulationRunPage').then(({ SimulationRunPage }) => ({ default: SimulationRunPage })));
const StakeholdersPage = lazy(() => import('../pages/StakeholdersPage').then(({ StakeholdersPage }) => ({ default: StakeholdersPage })));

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
            Buka Scenario Lab
          </Button>
        </div>
        <small>Scenario Lab menyediakan walkthrough antarmuka dan bukan bukti integrasi backend.</small>
      </main>
    );
  }

  return (
    <HashRouter>
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/" element={<ProjectHubPage />} />
          <Route path="/showcase" element={<DemoRecordingPage />} />
          <Route path="/demo" element={<Navigate to="/showcase" replace />} />
          <Route path="/projects/:projectId" element={<WorkspaceLayout />}>
            <Route index element={<Navigate to="quick" replace />} />
            <Route path="quick" element={<QuickSimulationPage />} />
            <Route path="graph" element={<GraphPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="compiler" element={<CompilerPage />} />
            <Route path="stakeholders" element={<StakeholdersPage />} />
            <Route path="scenario" element={<ScenarioPage />} />
            <Route path="simulation" element={<SimulationRunPage />} />
            <Route path="results" element={<ResultsPage />} />
            <Route path="report" element={<ExecutiveReportPage />} />
            <Route path="impact" element={<ImpactResponsePage />} />
            <Route path="analyst-report" element={<ReportPage />} />
            <Route path="chat" element={<EntityChatPage />} />
            <Route path="audit" element={<OperationsAuditPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </HashRouter>
  );
}

function RouteLoading() {
  return (
    <main className="page-loading" role="status" aria-live="polite">
      <span className="loading-pulse" aria-hidden="true" />
      <div>
        <strong>Menyiapkan ruang kerja</strong>
        <p>Memuat modul analisis lokal&hellip;</p>
      </div>
    </main>
  );
}
