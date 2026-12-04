import axios from 'axios';
import { FRONTEND_CONFIG } from '../utils/env';

/**
 * Shared Axios HTTP client configured for the future Spring Boot API gateway.
 * Uses HttpOnly cookie credentials when backend phases (Phase 3+) are active.
 * In Phase 2, frontend workflows use local interactive preview adapters while
 * keeping the exact API client configuration ready for backend integration.
 */
export const apiClient = axios.create({
  baseURL: FRONTEND_CONFIG.apiBaseUrl,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const BACKEND_INTEGRATION_STATUS = [
  {
    service: 'Frontend SPA (React + TypeScript)',
    phase: 'Phase 2',
    status: 'Active (Local Preview)',
    endpoint: 'Browser / Vite',
  },
  {
    service: 'Authentication & User Accounts',
    phase: 'Phase 3',
    status: 'Simulated Locally (Spring Boot Pending)',
    endpoint: `${FRONTEND_CONFIG.apiBaseUrl}/auth/*`,
  },
  {
    service: 'Document Storage & Metadata',
    phase: 'Phase 4',
    status: 'Implemented (Spring Boot /api/documents + Local/S3 Storage; Local Preview Fallback when Offline)',
    endpoint: `${FRONTEND_CONFIG.apiBaseUrl}/documents/*`,
  },
  {
    service: 'RAG Q&A, Search & Citation Verification',
    phase: 'Phases 5–10',
    status: 'Simulated Locally (FastAPI + Qdrant + Gemini Pending)',
    endpoint: `${FRONTEND_CONFIG.apiBaseUrl}/chat/*`,
  },
  {
    service: 'Multi-Doc Comparison & Real Analytics',
    phase: 'Phase 11',
    status: 'Simulated Locally (Metrics Pipeline Pending)',
    endpoint: `${FRONTEND_CONFIG.apiBaseUrl}/dashboard/*`,
  },
] as const;
