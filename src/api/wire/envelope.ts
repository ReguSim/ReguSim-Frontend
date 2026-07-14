import { z } from 'zod';
import { ApiError } from '../ApiError';
import { API_CONTRACT_VERSION, type WireApiErrorEnvelope } from './contract-v1';

const successEnvelopeSchema = z
  .object({
    apiContractVersion: z.literal(API_CONTRACT_VERSION),
    data: z.unknown(),
  })
  .strict();

const errorEnvelopeSchema = z
  .object({
    apiContractVersion: z.literal(API_CONTRACT_VERSION),
    error: z
      .object({
        code: z.string(),
        message: z.string(),
        details: z.unknown(),
        requestId: z.string(),
      })
      .strict(),
  })
  .strict();

export function unwrapApiEnvelope<T>(input: unknown): T {
  const parsed = successEnvelopeSchema.safeParse(input);
  if (!parsed.success) {
    throw new ApiError(
      'INVALID_RESPONSE',
      `Versi kontrak backend tidak cocok. Frontend memerlukan ${API_CONTRACT_VERSION}.`,
      { detail: parsed.error.message },
    );
  }
  return parsed.data.data as T;
}

export function parseApiErrorEnvelope(input: unknown): WireApiErrorEnvelope | null {
  const parsed = errorEnvelopeSchema.safeParse(input);
  return parsed.success ? (parsed.data as WireApiErrorEnvelope) : null;
}
