/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_MODE?: 'local' | 'demo';
  readonly VITE_LOCAL_API_ORIGIN?: string;
  readonly VITE_LOCAL_API_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
