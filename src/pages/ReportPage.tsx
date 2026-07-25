import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  Fingerprint,
  LoaderCircle,
  RefreshCw,
  ScrollText,
  ShieldAlert,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ApiError, humanizeApiError } from "../api/ApiError";
import { useReguSim } from "../app/useReguSim";
import { Button } from "../components/Button";
import { EvidenceDrawer } from "../components/EvidenceDrawer";
import { StatusBadge } from "../components/StatusBadge";
import { claimCategoryLabels } from "../domain/labels";
import type {
  ClaimCategory,
  ExportArtifact,
  SourceAnchor,
} from "../domain/models";

const categoryTone: Record<
  ClaimCategory,
  "success" | "warning" | "info" | "neutral"
> = {
  FACT: "success",
  ANALYST_ASSUMPTION: "warning",
  TEMPLATE_DEFAULT: "warning",
  DERIVED: "info",
  SIMULATED: "info",
  LLM_NARRATIVE: "neutral",
};

const categoryHelp: Record<ClaimCategory, string> = {
  FACT: "Ditautkan ke passage dokumen.",
  ANALYST_ASSUMPTION: "Input eksplisit milik analis.",
  TEMPLATE_DEFAULT: "Nilai awal yang belum menjadi fakta.",
  DERIVED: "Dihitung dari data terstruktur.",
  SIMULATED: "Frekuensi atau outcome dari batch.",
  LLM_NARRATIVE: "Narasi bantu; bukan hasil engine.",
};

export function ReportPage() {
  const { projectId } = useParams();
  const { api, workspace, replaceWorkspace, showNotice } = useReguSim();
  const [loadingReport, setLoadingReport] = useState(false);
  const [latestChecked, setLatestChecked] = useState(false);
  const [exporting, setExporting] = useState<"markdown" | "pdf" | null>(null);
  const [artifact, setArtifact] = useState<ExportArtifact | null>(null);
  const [openAnchor, setOpenAnchor] = useState<SourceAnchor | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const simulationId = workspace?.simulation?.id;
  const hasResults = Boolean(workspace?.results);

  useEffect(() => {
    setLatestChecked(false);
    setLocalError(null);
  }, [simulationId]);

  useEffect(() => {
    if (
      !api ||
      !workspace ||
      workspace.report ||
      !simulationId ||
      !hasResults ||
      latestChecked
    )
      return;
    const controller = new AbortController();
    setLoadingReport(true);
    void api
      .getLatestReport(simulationId, controller.signal)
      .then((report) => {
        if (!controller.signal.aborted)
          replaceWorkspace({ ...workspace, report });
      })
      .catch((caught: unknown) => {
        if (
          !controller.signal.aborted &&
          !(caught instanceof ApiError && caught.code === "NOT_FOUND")
        ) {
          setLocalError(humanizeApiError(caught));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLatestChecked(true);
          setLoadingReport(false);
        }
      });
    return () => controller.abort();
  }, [
    api,
    hasResults,
    latestChecked,
    replaceWorkspace,
    simulationId,
    workspace,
  ]);

  const evidenceById = useMemo(() => {
    const anchors = [
      ...(workspace?.candidates.flatMap(({ evidence }) => evidence) ?? []),
      ...(workspace?.results?.reactions.flatMap(({ evidence }) => evidence) ??
        []),
      ...(workspace?.report?.evidenceIndex ?? []),
    ];
    return new Map(anchors.map((anchor) => [anchor.passageId, anchor]));
  }, [
    workspace?.candidates,
    workspace?.report?.evidenceIndex,
    workspace?.results?.reactions,
  ]);

  if (!api || !workspace || !projectId) return null;
  const report = workspace.report;

  const exportReport = async (format: "markdown" | "pdf") => {
    if (!simulationId) return;
    setExporting(format);
    setLocalError(null);
    try {
      const nextArtifact = await api.exportReport(
        workspace.project.id,
        simulationId,
        format,
      );
      setArtifact(nextArtifact);
      showNotice(
        `${format === "pdf" ? "PDF" : "Markdown"} siap diunduh.`,
      );
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setExporting(null);
    }
  };

  const createReport = async () => {
    if (!simulationId) return;
    setLoadingReport(true);
    setLocalError(null);
    try {
      const nextReport = await api.createReport(simulationId);
      replaceWorkspace({ ...workspace, report: nextReport });
      setArtifact(null);
      setLatestChecked(true);
      showNotice(
        report
          ? "Draft RIA baru dibuat dari hasil tersimpan."
          : "Draft RIA telah dibuat.",
      );
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
    } finally {
      setLoadingReport(false);
    }
  };

  if (!report) {
    return (
      <div className="workflow-page">
        <header className="page-header">
          <div>
            <p className="eyebrow">07 · Evidence-linked output</p>
            <h1>Draft Regulatory Impact Analysis</h1>
            <p>
              Narasi dibuat setelah hasil deterministik tersimpan dan tidak
              dapat mengubah outcome simulasi.
            </p>
          </div>
        </header>
        {localError && (
          <div className="inline-alert inline-alert--danger" role="alert">
            <AlertTriangle size={17} />
            <span>{localError}</span>
          </div>
        )}
        <div className="empty-state empty-state--page">
          {loadingReport ? (
            <LoaderCircle className="spin" size={28} />
          ) : (
            <ScrollText size={28} />
          )}
          <h2>
            {loadingReport
              ? "Memuat draft dari hasil tersimpan"
              : "Draft RIA belum tersedia"}
          </h2>
          <p>
            {loadingReport
              ? "Memeriksa report terakhir tanpa membuat salinan baru."
              : "Hasil simulasi sudah tersedia. Buat draft saat analis siap meninjau 15 bagian RIA."}
          </p>
          {!loadingReport && (
            <div className="page-header__actions">
              <Button
                variant="primary"
                icon={<FileText size={17} />}
                onClick={() => void createReport()}
              >
                Buat draft RIA
              </Button>
              <Link
                className="button button--secondary button--medium"
                to={`/projects/${projectId}/results`}
              >
                Buka hasil
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  const claimCount = report.sections.reduce(
    (count, section) => count + section.claims.length,
    0,
  );
  const factCount = report.sections
    .flatMap(({ claims }) => claims)
    .filter(({ category }) => category === "FACT").length;
  const reviewCount = report.sections.filter(
    ({ status }) => status === "needs_review",
  ).length;
  const simulationSources = workspace.results?.manifest.sourceComposition;

  return (
    <div className="workflow-page workflow-page--wide">
      <header className="page-header">
        <div>
          <p className="eyebrow">07 · Evidence-linked output</p>
          <h1>Draft Regulatory Impact Analysis</h1>
          <p>
            Setiap klaim mempertahankan batas asalnya agar reviewer dapat
            membedakan bukti, asumsi, komputasi, simulasi, dan narasi AI.
          </p>
        </div>
        <div className="page-header__actions">
          <a
            className="button button--primary button--medium"
            href="/ReguSim-Impact-Brief-2026.pdf"
            download="ReguSim-Impact-Brief-2026.pdf"
          >
            <Download size={17} /> Unduh RIA PDF
          </a>
          <Button
            variant="ghost"
            icon={<RefreshCw size={17} />}
            disabled={Boolean(exporting) || loadingReport}
            onClick={() => void createReport()}
          >
            {loadingReport ? "Menyusun ulangâ€¦" : "Regenerasi draft"}
          </Button>
          <Button
            variant="secondary"
            icon={<FileText size={17} />}
            disabled={Boolean(exporting) || loadingReport}
            onClick={() => void exportReport("markdown")}
          >
            {exporting === "markdown" ? "Mengekspor…" : "Ekspor Markdown"}
          </Button>
          <Button
            variant="primary"
            icon={<Download size={17} />}
            disabled={Boolean(exporting) || loadingReport}
            onClick={() => void exportReport("pdf")}
          >
            {exporting === "pdf" ? "Menyiapkan PDF…" : "Siapkan ulang PDF"}
          </Button>
        </div>
      </header>

      {localError && (
        <div className="inline-alert inline-alert--danger" role="alert">
          <AlertTriangle size={17} />
          <span>{localError}</span>
        </div>
      )}

      <section className="report-summary-strip">
        <div>
          <small>Report snapshot</small>
          <strong>{report.schemaVersion}</strong>
        </div>
        <div>
          <small>Klaim</small>
          <strong>{claimCount}</strong>
        </div>
        <div>
          <small>Fakta tertaut</small>
          <strong>{factCount}</strong>
        </div>
        <div>
          <small>Perlu review</small>
          <strong>{reviewCount} bagian</strong>
        </div>
        <div>
          <small>Narrative order</small>
          <strong>{report.narrativeProvider}</strong>
        </div>
      </section>

      {simulationSources && (
        <section className="content-card results-manifest" aria-label="Sumber snapshot laporan">
          <div className="content-card__header">
            <div>
              <h2>Sumber simulation snapshot</h2>
              <p>Baseline, overlay, dan policy delta yang menjadi dasar draft ini.</p>
            </div>
          </div>
          <dl>
            <div><dt>Baseline</dt><dd><code>{simulationSources.baseline.packId}@{simulationSources.baseline.version}</code></dd></div>
            <div><dt>Graph snapshot</dt><dd><code>{simulationSources.graphSnapshotHash}</code></dd></div>
            <div><dt>Approved overlays</dt><dd>{simulationSources.approvedOverlayIds.join(', ') || 'Tidak ada'}</dd></div>
            <div><dt>Approved policy deltas</dt><dd>{simulationSources.approvedPolicyDeltaIds.join(', ') || 'Tidak ada'}</dd></div>
            <div><dt>Regulasi fokus</dt><dd>{simulationSources.focusRegulationDocumentIds.join(', ') || 'Tidak ada'}</dd></div>
          </dl>
        </section>
      )}

      <section className="claim-legend" aria-label="Legenda kategori klaim">
        {(Object.keys(claimCategoryLabels) as ClaimCategory[]).map(
          (category) => (
            <article key={category}>
              <StatusBadge tone={categoryTone[category]}>
                {category}
              </StatusBadge>
              <div>
                <strong>{claimCategoryLabels[category]}</strong>
                <small>{categoryHelp[category]}</small>
              </div>
            </article>
          ),
        )}
      </section>

      <div className="report-layout">
        <aside className="report-outline">
          <div>
            <ScrollText size={17} />
            <strong>Daftar bagian</strong>
          </div>
          <ol>
            {report.sections.map((section, index) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{section.title}</strong>
                  <StatusBadge
                    tone={section.status === "ready" ? "success" : "warning"}
                  >
                    {section.status === "ready" ? "Siap" : "Review"}
                  </StatusBadge>
                </a>
              </li>
            ))}
          </ol>
          <div className="report-outline__boundary">
            <ShieldAlert size={16} />
            <p>
              Draft ini adalah decision-support. Keputusan, interpretasi hukum,
              dan persetujuan tetap pada manusia.
            </p>
          </div>
        </aside>

        <main className="report-document">
          <header>
            <div>
              <p className="eyebrow">ReguSim · Draft RIA</p>
              <h2>{report.title}</h2>
              <p>
                Simulation ID <code>{report.simulationId}</code> · report v
                {report.version}
              </p>
            </div>
            <span>
              <FileCheck2 size={22} />
            </span>
          </header>
          {report.sections.map((section, index) => (
            <section
              id={section.id}
              key={section.id}
              className="report-section"
            >
              <div className="report-section__heading">
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{section.title}</h3>
                  <small>{section.claims.length} klaim terstruktur</small>
                </div>
                <StatusBadge
                  tone={section.status === "ready" ? "success" : "warning"}
                >
                  {section.status === "ready"
                    ? "Siap ditinjau"
                    : "Perlu review"}
                </StatusBadge>
              </div>
              {section.narrative && (
                <p className="report-section__narrative">{section.narrative}</p>
              )}
              <div className="report-claims">
                {section.claims.map((claim) => (
                  <article
                    key={claim.id}
                    className={`report-claim report-claim--${claim.category.toLocaleLowerCase("en-US")}`}
                  >
                    <div className="report-claim__meta">
                      <StatusBadge tone={categoryTone[claim.category]}>
                        {claim.category}
                      </StatusBadge>
                      <span>{claimCategoryLabels[claim.category]}</span>
                    </div>
                    <p>{claim.text}</p>
                    <div className="report-claim__evidence">
                      {claim.evidenceIds.length > 0 ? (
                        claim.evidenceIds.map((id) => {
                          const anchor = evidenceById.get(id);
                          return (
                            <button
                              type="button"
                              key={id}
                              disabled={!anchor}
                              onClick={() => anchor && setOpenAnchor(anchor)}
                            >
                              <BookOpen size={13} /> {id}
                            </button>
                          );
                        })
                      ) : (
                        <span>
                          {claim.category === "FACT"
                            ? "Evidence anchor belum dapat ditemukan"
                            : "Tidak mengklaim source anchor langsung"}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
          <footer>
            <Fingerprint size={15} />
            <span>Run hash</span>
            <code>{workspace.results?.runHash ?? "tidak tersedia"}</code>
            <span>
              · Prompt {report.promptManifest.id}@
              {report.promptManifest.version}
            </span>
          </footer>
        </main>
      </div>

      {artifact && (
        <section className="export-artifact" role="status">
          <span>
            <CheckCircle2 size={20} />
          </span>
          <div>
            <strong>{artifact.fileName}</strong>
            <p>
              Unduhan perangkat selesai ·{" "}
              {(artifact.sizeBytes / 1024).toLocaleString("id-ID", {
                maximumFractionDigits: 1,
              })}{" "}
              KB
            </p>
            <small>
              <a href={artifact.downloadPath} download={artifact.fileName}>Unduh file</a>
              {" · SHA-256 · "}<code>{artifact.sha256}</code>
            </small>
          </div>
          <StatusBadge tone="success">Terunduh</StatusBadge>
        </section>
      )}

      {openAnchor && (
        <EvidenceDrawer
          api={api}
          projectId={workspace.project.id}
          anchor={openAnchor}
          documentTitle={
            workspace.documents.find(({ id }) => id === openAnchor.documentId)
              ?.title
          }
          onClose={() => setOpenAnchor(null)}
        />
      )}
    </div>
  );
}
