export interface FrontendConfig {
  apiBaseUrl: string;
  runtimeMode: 'phase2-preview';
  backendConnected: boolean;
}

/**
 * Non-blocking frontend environment resolution for Phase 2.
 * Only reads non-secret VITE_API_BASE_URL (defaults safely to "/api").
 * Future backend/DB/Qdrant/MinIO/Gemini secrets are strictly server-side
 * and never checked or required by the browser bundle.
 */
export function getFrontendConfig(): FrontendConfig {
  const rawApiBase = import.meta.env.VITE_API_BASE_URL;
  const apiBaseUrl =
    typeof rawApiBase === 'string' && rawApiBase.trim().length > 0
      ? rawApiBase.trim()
      : '/api';

  return {
    apiBaseUrl,
    runtimeMode: 'phase2-preview',
    backendConnected: false,
  };
}

export const FRONTEND_CONFIG = getFrontendConfig();
