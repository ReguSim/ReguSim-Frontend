import type { Distribution, Relationship, ScenarioEvent } from './models';

export function prepareRelationshipForSave(relationship: Relationship): Relationship {
  return { ...structuredClone(relationship), provenance: 'analyst' };
}

export interface ScenarioEventDraftInput {
  id: string;
  type: ScenarioEvent['type'];
  date: string;
  label: string;
  atDay: number;
  sourceStakeholderId?: string;
  targetStakeholderIds: string[];
  targetObligationIds: string[];
  severity: Distribution;
  rationale: string;
}

export function prepareScenarioEvent(input: ScenarioEventDraftInput): ScenarioEvent {
  return {
    ...structuredClone(input),
    provenance: 'analyst',
    evidenceIds: [],
    confidence: 0.5,
    payload: {},
    hop: 0,
  };
}
