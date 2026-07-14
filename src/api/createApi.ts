import { DemoReguSimApi } from './DemoReguSimApi';
import { HttpReguSimApi } from './HttpReguSimApi';
import type { ReguSimApi } from './ReguSimApi';
import { getLocalSession } from './localSession';

export async function createApi(): Promise<ReguSimApi> {
  if (import.meta.env.VITE_API_MODE === 'demo') {
    return new DemoReguSimApi();
  }

  const session = await getLocalSession();
  return new HttpReguSimApi({
    origin: session.origin,
    token: session.token,
  });
}
