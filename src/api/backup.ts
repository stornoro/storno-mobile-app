import client from './client';

export interface BackupJob {
  id: string;
  type: 'backup' | 'restore';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  currentStep: string | null;
  filename: string | null;
  fileSize: number | null;
  metadata: Record<string, number> | null;
  errorMessage: string | null;
  completedAt: string | null;
  createdAt: string;
}

export const backupApi = {
  create: (includeFiles = true) =>
    client.post<{ job: BackupJob }>('/v1/backup', { includeFiles }),

  getStatus: (id: string) =>
    client.get<{ job: BackupJob }>(`/v1/backup/${id}/status`),

  getHistory: (limit = 20) =>
    client.get<{ data: BackupJob[] }>('/v1/backup/history', { params: { limit } }),

  getDownloadUrl: (id: string) =>
    `/v1/backup/${id}/download`,

  restore: (file: FormData) =>
    client.post<{ job: BackupJob }>('/v1/backup/restore', file, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  getRestoreStatus: (id: string) =>
    client.get<{ job: BackupJob }>(`/v1/backup/restore/${id}/status`),
};
