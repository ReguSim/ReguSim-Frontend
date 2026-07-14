import { describe, expect, it } from "vitest";
import { mapChatMessageDto } from "./mappers";
import type { WireChatMessageDto } from "./contract-v1";

describe("entity chat wire mapper", () => {
  it("maps chat-owned non-candidate anchors and keeps trace provenance separate", () => {
    const dto: WireChatMessageDto = {
      id: "message-1",
      role: "assistant",
      content: "Trace dan evidence dijelaskan terpisah.",
      evidenceIds: ["passage-without-candidate"],
      evidenceAnchors: [
        {
          passageId: "passage-without-candidate",
          documentTitle: "Lampiran operasional",
          sourceAnchor: {
            documentId: "document-1",
            page: null,
            section: "Lampiran A",
            paragraph: 4,
            startOffset: 10,
            endOffset: 70,
            excerpt: "Kesiapan log wajib diperiksa sebelum pelaporan insiden.",
          },
        },
      ],
      traceReferences: [
        {
          traceId: "trace-1",
          runIndex: 217,
          outlier: true,
          seed: 802,
          stakeholderId: "stakeholder-1",
          obligationId: "obligation-1",
          before: "preparing",
          after: "delayed",
          eventId: "event-1",
          eventType: "vendor_delayed",
          simulationDay: 14,
          ruleId: "rule-dependency-1",
          ruleSetVersion: "rules-1",
          reasonCode: "DEPENDENCY_DELAYED",
          sampledValue: 0.43,
          transitionProbability: 0.62,
          regulatoryEvidenceIds: ["passage-without-candidate"],
          assumptionIds: ["assumption-vendor"],
        },
      ],
      limitation: "Bukan pernyataan institusi nyata.",
      modelManifest: null,
      createdAt: "2026-07-14T00:00:00.000Z",
    };

    expect(mapChatMessageDto(dto)).toMatchObject({
      evidence: [
        {
          passageId: "passage-without-candidate",
          documentId: "document-1",
          documentTitle: "Lampiran operasional",
          section: "Lampiran A",
          quote: "Kesiapan log wajib diperiksa sebelum pelaporan insiden.",
        },
      ],
      traceReferences: [
        {
          traceId: "trace-1",
          runIndex: 217,
          outlier: true,
          seed: 802,
          ruleId: "rule-dependency-1",
          sampledValue: 0.43,
        },
      ],
    });
  });
});
