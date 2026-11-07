import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Modal } from '../shared/Modal';
import { groupsApi } from '../../api/groups';
import { communitiesApi } from '../../api/communities';
import { Community } from '../../types';
import { UserGroupIcon } from '@heroicons/react/24/outline';

interface InviteToGroupModalProps {
  open: boolean;
  onClose: () => void;
  targetUser: {
    id: string;
    name: string;
    avatarUrl?: string | null;
  };
  onSuccess?: () => void;
}

export function InviteToGroupModal({ open, onClose, targetUser, onSuccess }: InviteToGroupModalProps) {
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [note, setNote] = useState('');
  const queryClient = useQueryClient();

  const { data: communitiesData, isLoading: isLoadingCommunities } = useQuery({
    queryKey: ['communities', 'me'],
    queryFn: () => communitiesApi.getMyCommunities(),
    enabled: open,
  });

  const rawCommunities: Community[] = Array.isArray((communitiesData?.data as any)?.data)
    ? (communitiesData?.data as any).data
    : Array.isArray(communitiesData?.data)
      ? (communitiesData?.data as any)
      : [];

  // SparkRooms cannot be invited to: only communities allow invitations, and only admins can invite
  const adminCommunities = rawCommunities.filter(
    (c: any) => c.userRole === 'admin' || c.role === 'admin'
  );

  useEffect(() => {
    if (adminCommunities.length > 0 && !selectedGroupId) {
      setSelectedGroupId(adminCommunities[0].id);
    }
  }, [adminCommunities, selectedGroupId]);

  const inviteMutation = useMutation({
    mutationFn: () =>
      groupsApi.inviteMember(selectedGroupId, {
        userId: targetUser.id,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(`Invitation sent to ${targetUser.name}!`);
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      if (onSuccess) onSuccess();
      handleClose();
    },
    onError: (err: any) => {
      toast.error(
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to send invitation'
      );
    },
  });

  const handleClose = () => {
    setNote('');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId) {
      toast.error('Please select a community');
      return;
    }
    const isSelectedAdmin = adminCommunities.some((c) => c.id === selectedGroupId);
    if (!isSelectedAdmin) {
      toast.error('Only community administrators can send invitations');
      return;
    }
    inviteMutation.mutate();
  };

  return (
    <Modal open={open} onClose={handleClose} title={`Invite ${targetUser.name} to Community`}>
      {isLoadingCommunities ? (
        <div className="py-8 text-center text-sm text-gray-500">
          <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-primary-600 border-t-transparent mb-2" />
          <p>Loading your managed communities...</p>
        </div>
      ) : adminCommunities.length === 0 ? (
        <div className="py-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <UserGroupIcon className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-gray-900">No Admin Communities Found</h3>
          <p className="text-sm text-gray-500 max-w-sm mx-auto">
            You must be an administrator of a community to send invitations. Invitations to SparkRooms are disabled; SparkRooms can only be formed and joined through drops.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">
              Select Community *
            </label>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="block w-full rounded-lg border border-gray-300 py-2 px-3 text-sm text-gray-900 shadow-xs focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600 bg-white cursor-pointer"
            >
              {adminCommunities.map((comm: any) => {
                const members = comm.memberCount || comm.member_count || 1;
                return (
                  <option key={comm.id} value={comm.id}>
                    {comm.name} ({members} {members === 1 ? 'member' : 'members'})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">
              Invitation Note (Optional)
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Hey! We saw your profile and would love for you to join our community."
              className="block w-full rounded-lg border border-gray-300 p-2.5 text-sm text-gray-900 shadow-xs focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600 placeholder:text-gray-400"
            />
            <p className="mt-1 text-xs text-gray-400 text-right">
              {note.length} / 500
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 border border-gray-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={inviteMutation.isPending || !selectedGroupId}
              className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-600 focus:ring-offset-2 disabled:opacity-50 cursor-pointer"
            >
              {inviteMutation.isPending ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
