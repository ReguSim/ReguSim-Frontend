import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  BotMessageSquare,
  ChevronRight,
  Database,
  GitBranch,
  LoaderCircle,
  MessageSquareText,
  Send,
  ShieldAlert,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { humanizeApiError } from "../api/ApiError";
import { useReguSim } from "../app/useReguSim";
import { Button } from "../components/Button";
import { EvidenceDrawer } from "../components/EvidenceDrawer";
import { StatusBadge } from "../components/StatusBadge";
import { formatDateTime } from "../domain/labels";
import type { ChatMessage, EntityChat, SourceAnchor } from "../domain/models";

const suggestedQuestions = [
  "Mengapa state terlambat paling sering muncul?",
  "Evidence apa yang mendukung concern utama?",
  "Asumsi mana yang paling memengaruhi hasil?",
];

export function EntityChatPage() {
  const { projectId } = useParams();
  const { api, workspace } = useReguSim();
  const [selectedStakeholderId, setSelectedStakeholderId] = useState<
    string | null
  >(workspace?.results?.reactions[0]?.stakeholderId ?? null);
  const [chat, setChat] = useState<EntityChat | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [openAnchor, setOpenAnchor] = useState<SourceAnchor | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const simulationId =
    workspace?.results?.simulationId ?? workspace?.simulation?.id;

  useEffect(() => {
    if (!api || !simulationId || !selectedStakeholderId) return;
    const controller = new AbortController();
    setLoading(true);
    setLocalError(null);
    setChat(null);
    void api
      .getEntityChat(simulationId, selectedStakeholderId, controller.signal)
      .then((nextChat) => {
        if (!controller.signal.aborted) setChat(nextChat);
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setLocalError(humanizeApiError(caught));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [api, selectedStakeholderId, simulationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      block: "end",
      behavior: "smooth",
    });
  }, [chat?.messages.length, sending]);

  if (!api || !workspace || !projectId) return null;

  const reactions = workspace.results?.reactions ?? [];
  const selectedReaction =
    reactions.find(
      ({ stakeholderId }) => stakeholderId === selectedStakeholderId,
    ) ??
    reactions[0] ??
    null;

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !simulationId || !selectedStakeholderId || sending) return;
    const optimisticMessage: ChatMessage = {
      id: `pending-${globalThis.crypto.randomUUID()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
      evidenceIds: [],
      evidence: [],
      traceReferences: [],
      synthetic: false,
      modelManifest: null,
    };
    setDraft("");
    setSending(true);
    setLocalError(null);
    setChat((current) =>
      current
        ? { ...current, messages: [...current.messages, optimisticMessage] }
        : current,
    );
    try {
      await api.sendEntityMessage(simulationId, selectedStakeholderId, content);
      setChat(await api.getEntityChat(simulationId, selectedStakeholderId));
    } catch (caught) {
      setLocalError(humanizeApiError(caught));
      try {
        setChat(await api.getEntityChat(simulationId, selectedStakeholderId));
      } catch {
        setChat((current) =>
          current
            ? {
                ...current,
                messages: current.messages.filter(
                  ({ id }) => id !== optimisticMessage.id,
                ),
              }
            : current,
        );
      }
    } finally {
      setSending(false);
    }
  };

  if (!simulationId || reactions.length === 0) {
    return (
      <div className="workflow-page">
        <header className="page-header">
          <div>
            <p className="eyebrow">08 · Explanation layer</p>
            <h1>Entity chat</h1>
            <p>
              Chat menjelaskan snapshot hasil; bukan stakeholder nyata dan tidak
              mengubah simulation batch.
            </p>
          </div>
        </header>
        <div className="empty-state empty-state--page">
          <BotMessageSquare size={28} />
          <h2>Belum ada entitas hasil</h2>
          <p>Selesaikan simulasi untuk membuka penjelasan per stakeholder.</p>
          <Link
            className="button button--primary button--medium"
            to={`/projects/${projectId}/simulation`}
          >
            Buka simulasi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="workflow-page workflow-page--wide entity-chat-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">08 · Explanation layer</p>
          <h1>Entity chat</h1>
          <p>
            Tanyakan alasan state, driver, evidence, dan asumsi pada hasil yang
            sudah dibekukan. Riwayat disimpan lokal per simulation ID + entity
            ID.
          </p>
        </div>
        <StatusBadge tone="success">
          <Database size={13} /> Riwayat lokal persisten
        </StatusBadge>
      </header>

      {localError && (
        <div className="inline-alert inline-alert--danger" role="alert">
          <AlertTriangle size={17} />
          <span>{localError}</span>
        </div>
      )}

      <div className="entity-chat-layout">
        <aside className="chat-entity-panel">
          <div className="chat-entity-panel__heading">
            <UsersIcon />
            <div>
              <strong>Pilih entitas</strong>
              <small>{reactions.length} hasil stakeholder</small>
            </div>
          </div>
          <div className="chat-entity-list">
            {reactions.map((reaction) => (
              <button
                type="button"
                key={reaction.stakeholderId}
                className={
                  reaction.stakeholderId === selectedReaction?.stakeholderId
                    ? "is-active"
                    : ""
                }
                onClick={() => setSelectedStakeholderId(reaction.stakeholderId)}
              >
                <span>
                  {reaction.stakeholderName
                    .slice(0, 2)
                    .toLocaleUpperCase("id-ID")}
                </span>
                <div>
                  <strong>{reaction.stakeholderName}</strong>
                  <small>Penjelasan hasil model · {reaction.stance}</small>
                </div>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
          {selectedReaction && (
            <div className="chat-entity-context">
              <p className="eyebrow">Snapshot context</p>
              <strong>
                {selectedReaction.likelyActions[0] ??
                  selectedReaction.simulatedQuote}
              </strong>
              <dl>
                <div>
                  <dt>Concern</dt>
                  <dd>{selectedReaction.concerns.length}</dd>
                </div>
                <div>
                  <dt>Evidence</dt>
                  <dd>{selectedReaction.evidence.length}</dd>
                </div>
                <div>
                  <dt>Asumsi</dt>
                  <dd>{selectedReaction.assumptionKeys.length}</dd>
                </div>
              </dl>
            </div>
          )}
        </aside>

        <section className="chat-workspace">
          <header className="chat-workspace__header">
            <div className="stakeholder-avatar stakeholder-avatar--large">
              {selectedReaction?.stakeholderName
                .slice(0, 2)
                .toLocaleUpperCase("id-ID")}
            </div>
            <div>
              <span>Penjelasan berbasis snapshot</span>
              <h2>{selectedReaction?.stakeholderName}</h2>
            </div>
            <StatusBadge tone="warning">
              <Sparkles size={13} /> Penjelasan AI
            </StatusBadge>
          </header>

          <div className="chat-boundary">
            <ShieldAlert size={17} />
            <p>
              <strong>Keluaran model, bukan pernyataan institusi.</strong> Jawaban disusun
              dari hasil, trace, evidence, dan asumsi snapshot; periksa citation
              dan limitasi sebelum expert review.
            </p>
          </div>

          <div className="chat-messages" aria-live="polite">
            {loading ? (
              <div className="chat-loading">
                <LoaderCircle className="spin" size={24} />
                <span>Membuka riwayat lokal…</span>
              </div>
            ) : (
              chat?.messages.map((message) => (
                <article
                  key={message.id}
                  className={`chat-message chat-message--${message.role}`}
                >
                  <span className="chat-message__avatar">
                    {message.role === "assistant" ? (
                      <BotMessageSquare size={17} />
                    ) : (
                      <UserRound size={17} />
                    )}
                  </span>
                  <div>
                    <div className="chat-message__meta">
                      <strong>
                        {message.role === "assistant"
                          ? selectedReaction?.stakeholderName
                          : "Analis"}
                      </strong>
                      <span>{formatDateTime(message.createdAt)}</span>
                      {message.synthetic && (
                        <StatusBadge tone="warning">Sintetis</StatusBadge>
                      )}
                      {message.modelManifest && (
                        <StatusBadge tone="info">
                          {message.modelManifest.provider} ·{" "}
                          {message.modelManifest.model}@
                          {message.modelManifest.version}
                        </StatusBadge>
                      )}
                    </div>
                    <p>{message.content}</p>
                    {message.evidenceIds.length > 0 && (
                      <div className="chat-citations">
                        <strong>Regulatory source anchors</strong>
                        {message.evidenceIds.map((id) => {
                          const anchor = message.evidence.find(
                            ({ passageId }) => passageId === id,
                          );
                          return (
                            <button
                              type="button"
                              key={id}
                              disabled={!anchor}
                              onClick={() => anchor && setOpenAnchor(anchor)}
                            >
                              <BookOpen size={13} /> {anchor?.section ?? id}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {message.traceReferences.length > 0 && (
                      <div className="chat-trace-references">
                        <strong>
                          <GitBranch size={13} /> Simulation trace provenance
                        </strong>
                        <div>
                          {message.traceReferences.map((reference) => (
                            <Link
                              key={`${reference.runIndex}:${reference.traceId}`}
                              to={`/projects/${projectId}/results`}
                              title={`Buka hasil untuk trace ${reference.traceId}`}
                            >
                              <span>
                                <code>{reference.traceId}</code>
                                {reference.outlier && (
                                  <StatusBadge tone="warning">
                                    Outlier
                                  </StatusBadge>
                                )}
                              </span>
                              <small>
                                run {reference.runIndex} · seed {reference.seed}{" "}
                                · rule <code>{reference.ruleId}</code> · sample{" "}
                                {reference.sampledValue === null
                                  ? "deterministik"
                                  : reference.sampledValue.toFixed(3)}{" "}
                                · p{" "}
                                {(
                                  reference.transitionProbability * 100
                                ).toFixed(1)}
                                %
                              </small>
                            </Link>
                          ))}
                        </div>
                        <small>
                          Trace ID menjelaskan proses simulasi; bukan passage
                          atau bukti regulasi.
                        </small>
                      </div>
                    )}
                    {message.limitation && (
                      <div className="chat-message__limitation">
                        <ShieldAlert size={14} />
                        <span>{message.limitation}</span>
                      </div>
                    )}
                  </div>
                </article>
              ))
            )}
            {sending && (
              <div className="chat-thinking" role="status">
                <span className="loading-pulse" />
                <p>Menyusun penjelasan dari snapshot tersimpan…</p>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {chat && chat.messages.length <= 1 && (
            <div className="chat-suggestions">
              <span>Pertanyaan awal</span>
              {suggestedQuestions.map((question) => (
                <button
                  type="button"
                  key={question}
                  onClick={() => setDraft(question)}
                >
                  {question}
                </button>
              ))}
            </div>
          )}

          <form
            className="chat-composer"
            onSubmit={(event) => void sendMessage(event)}
          >
            <label htmlFor="entity-question" className="sr-only">
              Pertanyaan untuk entity chat
            </label>
            <textarea
              id="entity-question"
              rows={2}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Tanyakan alasan state, driver, evidence, atau asumsi…"
              disabled={sending || loading}
            />
            <Button
              type="submit"
              variant="primary"
              icon={<Send size={17} />}
              disabled={sending || loading || draft.trim().length === 0}
            >
              Kirim
            </Button>
            <small>
              Jawaban tidak mengubah state, report, trace, atau run hash.
            </small>
          </form>
        </section>

        <aside className="chat-limitations-panel">
          <div>
            <ShieldAlert size={17} />
            <strong>Limitasi aktif</strong>
          </div>
          <ul>
            {workspace.results?.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="chat-limitations-panel__rules">
            <strong>Gunakan jawaban untuk</strong>
            <span>• Menelusuri trace</span>
            <span>• Menemukan evidence</span>
            <span>• Menyiapkan pertanyaan expert</span>
            <strong>Jangan gunakan untuk</strong>
            <span>• Klaim sikap aktor nyata</span>
            <span>• Interpretasi hukum final</span>
            <span>• Prediksi kausal</span>
          </div>
          <Link to={`/projects/${projectId}/results`}>
            <MessageSquareText size={14} /> Kembali ke trace
          </Link>
        </aside>
      </div>

      {openAnchor && (
        <EvidenceDrawer
          api={api}
          projectId={workspace.project.id}
          anchor={openAnchor}
          documentTitle={
            openAnchor.documentTitle ??
            workspace.documents.find(({ id }) => id === openAnchor.documentId)
              ?.title
          }
          onClose={() => setOpenAnchor(null)}
        />
      )}
    </div>
  );
}

function UsersIcon() {
  return <MessageSquareText size={18} aria-hidden="true" />;
}
