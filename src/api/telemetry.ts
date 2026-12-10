import axios from 'axios';
import { useAuthStore } from '../stores/authStore';
import { useCompanyStore } from '../stores/companyStore';

const TELEMETRY_BASE = 'https://api.storno.ro/api';

const telemetryClient = axios.create({
  baseURL: TELEMETRY_BASE,
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 10_000,
});

telemetryClient.interceptors.request.use((config) => {
  const { token } = useAuthStore.getState();
  const { selectedCompanyId } = useCompanyStore.getState();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (selectedCompanyId) {
    config.headers['X-Company'] = selectedCompanyId;
  }
  return config;
});

export interface TelemetryPayload {
  events: Array<{
    event: string;
    properties?: Record<string, unknown>;
    timestamp: string;
  }>;
  platform: string;
  app_version: string;
}

export const telemetryApi = {
  sendBatch: (payload: TelemetryPayload) =>
    telemetryClient.post('/v1/telemetry', payload),
};
