import type {
  ClaimCategory,
  ClauseModality,
  DataClassification,
  ObligationState,
  Provenance,
  ReviewStatus,
} from './models';

export const classificationLabels: Record<DataClassification, string> = {
  public: 'Publik',
  internal: 'Internal',
  confidential: 'Rahasia',
  restricted: 'Terbatas',
};

export const modalityLabels: Record<ClauseModality, string> = {
  obligation: 'Kewajiban',
  prohibition: 'Larangan',
  right: 'Hak',
  authority: 'Kewenangan',
  definition: 'Definisi',
  exception: 'Pengecualian',
  sanction: 'Sanksi',
  other: 'Lainnya',
};

export const reviewStatusLabels: Record<ReviewStatus, string> = {
  pending: 'Perlu ditinjau',
  accepted: 'Diterima',
  edited: 'Diperbaiki',
  rejected: 'Ditolak',
};

export const provenanceLabels: Record<Provenance | 'unknown', string> = {
  evidence: 'Bukti dokumen',
  analyst: 'Asumsi analis',
  template: 'Nilai awal template',
  derived: 'Hasil turunan',
  unknown: 'Belum diketahui',
};

export const stateLabels: Record<ObligationState, string> = {
  not_assessed: 'Belum dinilai',
  assessing: 'Sedang menilai',
  clarification_requested: 'Meminta klarifikasi',
  preparing: 'Menyiapkan implementasi',
  compliant: 'Patuh',
  partially_compliant: 'Patuh sebagian',
  delayed: 'Terlambat',
  objecting: 'Mengajukan keberatan',
  non_compliant: 'Tidak patuh',
  exempt: 'Dikecualikan',
};

export const claimCategoryLabels: Record<ClaimCategory, string> = {
  FACT: 'Fakta',
  ANALYST_ASSUMPTION: 'Asumsi analis',
  TEMPLATE_DEFAULT: 'Nilai awal template',
  DERIVED: 'Hasil turunan',
  SIMULATED: 'Hasil simulasi',
  LLM_NARRATIVE: 'Narasi bantuan AI',
};

export function confidenceBand(value: number): 'high' | 'medium' | 'low' {
  if (value >= 0.8) return 'high';
  if (value >= 0.6) return 'medium';
  return 'low';
}

export function formatPercent(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
  }).format(new Date(value));
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
