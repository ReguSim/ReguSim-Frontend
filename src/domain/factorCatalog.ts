import type { ScenarioParameter, StakeholderAttribute } from './models';

export const canonicalStakeholderFactors = [
  ['technology_capacity', 'Kapasitas teknologi'],
  ['people_capacity', 'Kapasitas SDM'],
  ['process_maturity', 'Kematangan proses'],
  ['budget_capacity', 'Kapasitas anggaran'],
  ['data_readiness', 'Kesiapan data'],
  ['legal_exposure', 'Paparan kewajiban hukum'],
  ['sanction_exposure', 'Paparan konsekuensi/sanksi'],
  ['incentive_alignment', 'Keselarasan insentif'],
  ['compliance_cost', 'Beban kepatuhan'],
  ['dependency_gap', 'Kesenjangan dependency'],
  ['uncertainty', 'Ketidakpastian implementasi'],
  ['operational_disruption', 'Gangguan operasional'],
  ['influence', 'Pengaruh implementasi'],
] as const;

export const canonicalScenarioParameters: Array<{
  key: ScenarioParameter['key'];
  label: string;
}> = [
  { key: 'enforcement_intensity', label: 'Intensitas pengawasan' },
  { key: 'sanction_severity', label: 'Keparahan konsekuensi' },
  { key: 'guidance_clarity', label: 'Kejelasan pedoman' },
  { key: 'support_incentive_level', label: 'Dukungan dan insentif transisi' },
  { key: 'peer_pressure', label: 'Tekanan/adopsi sejawat' },
  { key: 'clarity_event_multiplier', label: 'Dampak event pada kejelasan' },
  { key: 'timeline_pressure', label: 'Tekanan tenggat' },
];

const factorLabels = new Map<string, string>(canonicalStakeholderFactors);

export function stakeholderFactorLabel(key: string): string {
  return factorLabels.get(key) ?? key.replaceAll('_', ' ');
}

export function withCanonicalStakeholderAttributes(
  attributes: StakeholderAttribute[],
): StakeholderAttribute[] {
  const byKey = new Map(attributes.map((attribute) => [attribute.key, attribute]));
  return [
    ...canonicalStakeholderFactors.map(([key, label]) =>
      structuredClone(
        byKey.get(key) ?? {
          key,
          label,
          distribution: null,
          provenance: 'unknown' as const,
          confidence: null,
          evidenceIds: [],
          note: 'Belum diketahui; rule-set fallback berlaku sampai analis mengisi distribusi.',
        },
      ),
    ),
    ...attributes
      .filter(({ key }) => !factorLabels.has(key))
      .map((attribute) => structuredClone(attribute)),
  ];
}
