export type ApiErrorCode =
  | 'NETWORK_UNAVAILABLE'
  | 'REQUEST_TIMEOUT'
  | 'UNAUTHORIZED_LOCAL_CLIENT'
  | 'INVALID_RESPONSE'
  | 'VALIDATION_FAILED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNKNOWN';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;
  readonly detail?: string;

  constructor(code: ApiErrorCode, message: string, options?: { status?: number; detail?: string; cause?: unknown }) {
    super(message, { cause: options?.cause });
    this.name = 'ApiError';
    this.code = code;
    this.status = options?.status;
    this.detail = options?.detail;
  }
}

export function humanizeApiError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Terjadi kendala yang belum dikenali. Coba lagi atau buka diagnostik.';
}
