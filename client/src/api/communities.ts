import apiClient from './client';
import type { Community, CommunityDeletionProposal } from '../types';

export const communitiesApi = {
  getMyCommunities: () =>
    apiClient.get<Community[]>('/communities/me'),

  getDetail: (id: string) =>
    apiClient.get<Community>(`/communities/${id}`),

  create: (data: {
    name: string;
    description?: string;
    type?: 'permanent' | 'temporary';
    durationDays?: number | null;
    maxMembers?: number;
  }) =>
    apiClient.post<Community>('/communities', data),

  join: (id: string) =>
    apiClient.post<{ success: boolean; message: string }>(`/communities/${id}/join`),

  leave: (id: string) =>
    apiClient.post<{ success: boolean; message: string }>(`/communities/${id}/leave`),

  deleteCommunity: (id: string) =>
    apiClient.delete<{ success: boolean; message: string; deleted?: boolean }>(`/communities/${id}`),

  createDeletionProposal: (id: string, data?: { reason?: string | null }) =>
    apiClient.post<{
      success: boolean;
      deleted: boolean;
      message: string;
      proposal?: CommunityDeletionProposal;
    }>(`/communities/${id}/deletion-proposals`, data || {}),

  getActiveDeletionProposal: (id: string) =>
    apiClient.get<{ proposal: CommunityDeletionProposal | null }>(
      `/communities/${id}/deletion-proposals/active`
    ),

  voteDeletionProposal: (id: string, proposalId: string, vote: 'delete' | 'reject') =>
    apiClient.post<{
      success: boolean;
      deleted: boolean;
      status?: string;
      deleteVotesCount?: number;
      rejectVotesCount?: number;
      requiredVotes?: number;
      totalAdmins?: number;
      message: string;
    }>(`/communities/${id}/deletion-proposals/${proposalId}/vote`, { vote }),

  cancelDeletionProposal: (id: string, proposalId: string) =>
    apiClient.delete<{ success: boolean; message: string }>(
      `/communities/${id}/deletion-proposals/${proposalId}`
    ),
};
