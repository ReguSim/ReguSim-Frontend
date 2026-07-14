import { describe, expect, it } from 'vitest';
import { canonicalScenarioParameters, withCanonicalStakeholderAttributes } from './factorCatalog';
import { prepareRelationshipForSave, prepareScenarioEvent } from './editorInputs';

describe('canonical analyst editor inputs', () => {
  it('preserves a relationship range instead of collapsing it to a fixed center', () => {
    const saved = prepareRelationshipForSave({
      id: 'relationship-1',
      sourceId: 'stakeholder-a',
      targetId: 'stakeholder-b',
      type: 'depends_on',
      strength: { type: 'uniform', min: 0.1, max: 0.8 },
      confidence: 0.6,
      provenance: 'template',
      evidenceIds: [],
      rationale: 'Rentang hasil review awal.',
      bidirectional: false,
      version: 1,
    });

    expect(saved.strength).toEqual({ type: 'uniform', min: 0.1, max: 0.8 });
    expect(saved.provenance).toBe('analyst');
  });

  it('preserves event severity distribution and rationale on submit', () => {
    const saved = prepareScenarioEvent({
      id: 'event-1',
      type: 'external_shock',
      date: '2026-08-01',
      label: 'Gangguan eksternal',
      atDay: 18,
      targetStakeholderIds: [],
      targetObligationIds: [],
      severity: { type: 'triangular', min: 0.2, mode: 0.5, max: 0.9 },
      rationale: 'Stress range yang perlu dikonfirmasi.',
    });

    expect(saved).toMatchObject({
      severity: { type: 'triangular', min: 0.2, mode: 0.5, max: 0.9 },
      rationale: 'Stress range yang perlu dikonfirmasi.',
      provenance: 'analyst',
    });
  });

  it('exposes missing canonical factor keys as explicit unknown values', () => {
    const attributes = withCanonicalStakeholderAttributes([]);
    expect(attributes.find(({ key }) => key === 'uncertainty')).toMatchObject({
      distribution: null,
      provenance: 'unknown',
    });
    expect(attributes.find(({ key }) => key === 'legal_exposure')).toBeDefined();
    expect(attributes.find(({ key }) => key === 'influence')).toBeDefined();
  });

  it('exposes only scenario parameters consumed by the backend engine', () => {
    const keys = canonicalScenarioParameters.map(({ key }) => key);
    expect(keys).toContain('support_incentive_level');
    expect(keys).toContain('timeline_pressure');
    expect(keys).not.toContain('support_level');
    expect(keys).not.toContain('operational_shock');
  });
});
