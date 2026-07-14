import { describe, expect, it } from 'vitest';
import { ApiError } from '../ApiError';
import { API_CONTRACT_VERSION } from './contract-v1';
import { parseApiErrorEnvelope, unwrapApiEnvelope } from './envelope';

describe('versioned API envelope', () => {
  it('unwraps data only for the canonical contract version', () => {
    expect(
      unwrapApiEnvelope<{ ready: boolean }>({
        apiContractVersion: API_CONTRACT_VERSION,
        data: { ready: true },
      }),
    ).toEqual({ ready: true });
  });

  it('rejects incompatible or missing contract versions', () => {
    expect(() =>
      unwrapApiEnvelope({ apiContractVersion: 'older-contract', data: {} }),
    ).toThrow(ApiError);
    expect(() => unwrapApiEnvelope({ data: {} })).toThrow(/Versi kontrak backend tidak cocok/);
  });

  it('parses the canonical error envelope without accepting arbitrary JSON', () => {
    expect(
      parseApiErrorEnvelope({
        apiContractVersion: API_CONTRACT_VERSION,
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Input tidak valid.',
          details: { field: 'name' },
          requestId: 'request-1',
        },
      }),
    ).toMatchObject({ error: { code: 'VALIDATION_FAILED', requestId: 'request-1' } });
    expect(parseApiErrorEnvelope({ message: 'not-an-envelope' })).toBeNull();
  });
});
