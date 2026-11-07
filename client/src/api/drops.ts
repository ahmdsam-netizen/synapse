import apiClient from './client';
import type { Drop, PaginatedResponse, DropSparkNotification } from '../types';

export const dropsApi = {
  getDrops: (cursor?: string | null, limit: number = 20, userId?: string) =>
    apiClient.get<PaginatedResponse<Drop>>('/drops', { params: { cursor, limit, userId } }),

  createDrop: (content: string) =>
    apiClient.post<{ status: string; data: Drop }>('/drops', { content }),

  voteDrop: (id: string, voteType: 'up' | 'down' | 'spark' | 'pass') =>
    apiClient.post<{ status: string; data: { dropId: string; userVote: 'up' | 'down' | 'spark' | 'pass' | null; upVotes: number; downVotes: number } }>(
      `/drops/${id}/vote`,
      { voteType }
    ),

  deleteDrop: (id: string) =>
    apiClient.delete<{ status: string; data: { success: boolean } }>(`/drops/${id}`),

  getReceivedSparks: () =>
    apiClient.get<{ status: string; data: DropSparkNotification[] }>('/drops/sparks/received'),

  agreeSpark: (dropId: string, actorId: string, roomName?: string) =>
    apiClient.post<{ status: string; data: { success: boolean; groupId: string; message: string } }>(
      `/drops/${dropId}/agree`,
      { actorId, roomName }
    ),

  dismissSpark: (dropId: string, actorId: string) =>
    apiClient.post<{ status: string; data: { success: boolean; message: string } }>(
      `/drops/${dropId}/dismiss`,
      { actorId }
    ),
};
