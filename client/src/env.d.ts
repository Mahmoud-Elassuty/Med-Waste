/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_SOURCE?: 'local' | 'api';
  readonly VITE_USE_MOCK?: string;
  readonly VITE_FEATURE_AI?: string;
  readonly VITE_DEV_ROLE?: 'customer' | 'admin';
  readonly VITE_SHOW_PLACEHOLDER_NOTES?: string;
}
