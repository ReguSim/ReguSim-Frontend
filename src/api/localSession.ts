import { invoke, isTauri } from '@tauri-apps/api/core';
import { ApiError } from './ApiError';

export interface LocalSession {
  origin: string;
  token: string;
  managedSidecar: boolean;
}

export async function getLocalSession(): Promise<LocalSession> {
  if (isTauri()) {
    return invoke<LocalSession>('bootstrap_local_api');
  }

  if (import.meta.env.DEV) {
    return {
      origin: import.meta.env.VITE_LOCAL_API_ORIGIN ?? 'http://127.0.0.1:43123',
      token: import.meta.env.VITE_LOCAL_API_TOKEN ?? '',
      managedSidecar: false,
    };
  }

  throw new ApiError(
    'UNAUTHORIZED_LOCAL_CLIENT',
    'Sesi backend lokal tidak tersedia. Jalankan aplikasi melalui desktop shell ReguSim.',
  );
}
