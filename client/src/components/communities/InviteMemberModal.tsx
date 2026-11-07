import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Modal } from '../shared/Modal';
import { connectionsApi } from '../../api/connections';
import { searchApi } from '../../api/search';
import { groupsApi } from '../../api/groups';
import { communitiesApi } from '../../api/communities';
import { Community } from '../../types';
import { getInitials } from '../../lib/utils';
import {
  MagnifyingGlassIcon,
  UserPlusIcon,
  CheckIcon,
  XMarkIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';

interface InviteMemberModalProps {
  open: boolean;
  onClose: () => void;
  groupId: string;
  groupName: string;
  isCommunity?: boolean;
  isAdmin?: boolean;
  existingMemberIds?: string[];
  onSuccess?: () => void;
}

export function InviteMemberModal({
  open,
  onClose,
  groupId,
  groupName,
  isCommunity = true,
  isAdmin,
  existingMemberIds = [],
  onSuccess,
}: InviteMemberModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [note, setNote] = useState('');
  const queryClient = useQueryClient();

  const { data: myCommunitiesData, isLoading: isLoadingCommunities } = useQuery({
    queryKey: ['communities', 'me'],
    queryFn: () => communitiesApi.getMyCommunities(),
    enabled: open && isAdmin === undefined,
  });

  const rawCommunities: Community[] = (myCommunitiesData?.data as any)?.data || myCommunitiesData?.data || [];
  const resolvedIsAdmin = isAdmin !== undefined
    ? isAdmin
    : rawCommunities.some((c: any) => c.id === groupId && (c.userRole === 'admin' || (c as any).role === 'admin'));

  // 1. Fetch user's accepted connections (Connected Peers)
  const { data: connectionsData, isLoading: isLoadingConnections } = useQuery({
    queryKey: ['connections', 'for-invite'],
    queryFn: async () => {
      const res = await connectionsApi.list(null, 100);
      const body = res.data as any;
      return Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
    },
    enabled: open,
  });

  const connectedUsers: any[] = connectionsData || [];
  const connectedUserIds = useMemo(
    () => new Set(connectedUsers.map((u) => u.id)),
    [connectedUsers]
  );

  const trimmedQuery = searchQuery.trim();
  const hasSearchQuery = trimmedQuery.length > 0;

  // 2. Fetch platform search results when search bar has text
  const { data: searchResults, isLoading: isSearching } = useQuery({
    queryKey: ['search-users-for-invite', trimmedQuery],
    queryFn: async () => {
      const res = await searchApi.searchUsers({ q: trimmedQuery }, null, 25);
      const body = res.data as any;
      return Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
    },
    enabled: open && hasSearchQuery,
  });

  // Filter connected peers matching the query
  const matchingConnected = useMemo(() => {
    if (!hasSearchQuery) return connectedUsers;
    const q = trimmedQuery.toLowerCase();
    return connectedUsers.filter((u) => {
      const name = (u.name || '').toLowerCase();
      const college = (u.collegeName || u.college_name || '').toLowerCase();
      const branch = (u.branch || '').toLowerCase();
      const skills = (u.skills || [])
        .map((s: any) => (typeof s === 'string' ? s : s.name).toLowerCase())
        .join(' ');
      return name.includes(q) || college.includes(q) || branch.includes(q) || skills.includes(q);
    });
  }, [connectedUsers, hasSearchQuery, trimmedQuery]);

  // Other platform students not already in the user's connections
  const otherStudents = useMemo(() => {
    if (!hasSearchQuery) return [];
    return (searchResults || []).filter((u: any) => !connectedUserIds.has(u.id));
  }, [searchResults, connectedUserIds, hasSearchQuery]);

  const inviteMutation = useMutation({
    mutationFn: () =>
      groupsApi.inviteMember(groupId, {
        userId: selectedUser.id,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(`Invitation sent to ${selectedUser.name}!`);
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      queryClient.invalidateQueries({ queryKey: ['communities', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-invites'] });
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
    setSearchQuery('');
    setSelectedUser(null);
    setNote('');
    onClose();
  };

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedIsAdmin) {
      toast.error('Only community administrators can send invitations');
      return;
    }
    if (!selectedUser) {
      toast.error('Please select a student to invite');
      return;
    }
    inviteMutation.mutate();
  };

  const entityType = 'Community';

  const renderUserItem = (u: any, isConnected: boolean) => {
    const isSelected = selectedUser?.id === u.id;
    const isMember = existingMemberIds.includes(u.id);
    const isClosed = u.openToInvites === false || u.open_to_invites === false;
    const uName = u.name || 'Anonymous Student';
    const college = u.collegeName || u.college_name || u.college?.name || '';
    const branch = u.branch || '';
    const subtitle = [branch, college].filter(Boolean).join(' • ');

    return (
      <div
        key={u.id}
        onClick={() => {
          if (!isMember && !isClosed) {
            setSelectedUser(isSelected ? null : u);
          }
        }}
        className={`flex items-center justify-between p-3 transition-colors ${
          isSelected
            ? 'bg-primary-50/70 border-l-2 border-primary-600'
            : isMember || isClosed
            ? 'bg-gray-50/70 opacity-60 cursor-not-allowed'
            : 'hover:bg-gray-50 cursor-pointer'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {u.avatarUrl || u.avatar_url ? (
            <img
              src={u.avatarUrl || u.avatar_url}
              alt={uName}
              className="h-9 w-9 rounded-full object-cover shrink-0 ring-1 ring-gray-200"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-700">
              {getInitials(uName)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-xs font-semibold text-gray-900 truncate">
                {uName}
              </p>
              {isConnected && (
                <span className="inline-flex items-center rounded-md bg-primary-50 px-1.5 py-0.5 text-[10px] font-medium text-primary-700 border border-primary-200">
                  Connected
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-500 truncate mt-0.5">
              {subtitle || 'Verified Student'}
            </p>
          </div>
        </div>

        <div className="shrink-0 ml-2">
          {isMember ? (
            <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 border border-gray-200">
              Already Member
            </span>
          ) : isClosed ? (
            <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-500 border border-gray-200">
              Invites Closed
            </span>
          ) : isSelected ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-primary-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
              <CheckIcon className="h-3.5 w-3.5" />
              Selected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition-colors">
              <UserPlusIcon className="h-3.5 w-3.5 text-gray-500" />
              Select
            </span>
          )}
        </div>
      </div>
    );
  };

  const totalResults = matchingConnected.length + otherStudents.length;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={`Invite Student to ${groupName}`}
      size="md"
    >
      {isAdmin === undefined && isLoadingCommunities ? (
        <div className="py-8 text-center text-xs text-gray-500">
          <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-primary-600 border-t-transparent mb-2" />
          <p>Verifying admin permissions...</p>
        </div>
      ) : !resolvedIsAdmin ? (
        <div className="py-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <UserGroupIcon className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-gray-900">Admin Privileges Required</h3>
          <p className="text-sm text-gray-500 max-w-sm mx-auto">
            Only administrators of this community are authorized to invite new members.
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
        <form onSubmit={handleSendInvite} className="space-y-4">
        {/* Search bar */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            Search Students
          </label>
          <div className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by student name, college, or skills..."
              className="block w-full rounded-lg border border-gray-300 pl-9 pr-8 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] text-gray-500">
            {hasSearchQuery
              ? `Showing search results for "${trimmedQuery}"`
              : 'Showing your connected peers. Type above to search any student across campus.'}
          </p>
        </div>

        {/* User List Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <UserGroupIcon className="h-4 w-4 text-primary-700" />
            <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
              {hasSearchQuery ? `Search Results (${totalResults})` : `Connected Peers (${connectedUsers.length})`}
            </span>
          </div>
          {selectedUser && (
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="text-xs text-primary-700 hover:text-primary-800 font-semibold cursor-pointer"
            >
              Clear Selection
            </button>
          )}
        </div>

        {/* User List Box */}
        <div className="max-h-60 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100 bg-white">
          {isLoadingConnections || (hasSearchQuery && isSearching) ? (
            <div className="p-6 text-center text-xs text-gray-500">
              <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-primary-600 border-t-transparent mb-2" />
              <p>{hasSearchQuery ? 'Searching students...' : 'Loading connected peers...'}</p>
            </div>
          ) : !hasSearchQuery && connectedUsers.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-500">
              <UserGroupIcon className="mx-auto h-8 w-8 text-gray-300 mb-1.5" />
              <p className="font-semibold text-gray-700">No connected peers yet</p>
              <p className="mt-0.5 text-gray-400 max-w-xs mx-auto">
                Type a student name or college in the search bar above to invite any verified student across institutions.
              </p>
            </div>
          ) : hasSearchQuery && totalResults === 0 ? (
            <div className="p-6 text-center text-xs text-gray-500">
              <MagnifyingGlassIcon className="mx-auto h-8 w-8 text-gray-300 mb-1.5" />
              <p className="font-semibold text-gray-700">No students found</p>
              <p className="mt-0.5 text-gray-400">
                No students matched &quot;{trimmedQuery}&quot;. Try a different name or keyword.
              </p>
            </div>
          ) : (
            <div>
              {/* Connected Peers Section */}
              {matchingConnected.length > 0 && (
                <div>
                  {hasSearchQuery && (
                    <div className="bg-gray-50 px-3 py-1.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Connected Peers ({matchingConnected.length})
                    </div>
                  )}
                  {matchingConnected.map((u: any) => renderUserItem(u, true))}
                </div>
              )}

              {/* Other Search Results Section */}
              {hasSearchQuery && otherStudents.length > 0 && (
                <div>
                  <div className="bg-gray-50 px-3 py-1.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wider border-y border-gray-100">
                    Other Students ({otherStudents.length})
                  </div>
                  {otherStudents.map((u: any) => renderUserItem(u, false))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Selected student badge preview */}
        {selectedUser && (
          <div className="rounded-lg border border-primary-200 bg-primary-50/60 p-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              {selectedUser.avatarUrl || selectedUser.avatar_url ? (
                <img
                  src={selectedUser.avatarUrl || selectedUser.avatar_url}
                  alt={selectedUser.name}
                  className="h-8 w-8 rounded-full object-cover shrink-0 ring-1 ring-primary-300"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-200 text-xs font-bold text-primary-800">
                  {getInitials(selectedUser.name || 'User')}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-primary-950 truncate">
                  {selectedUser.name}
                </p>
                <p className="text-[10px] text-primary-700 truncate">
                  Ready to invite to {groupName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="text-xs text-primary-700 hover:text-primary-900 font-medium px-2 py-1 rounded hover:bg-primary-100/50 cursor-pointer"
            >
              Change
            </button>
          </div>
        )}

        {/* Note input */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
            Invitation Note (Optional)
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={`Add a personal note welcoming them to ${groupName}...`}
            className="block w-full rounded-lg border border-gray-300 p-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600"
          />
          <p className="mt-1 text-[10px] text-gray-400 text-right">{note.length} / 500</p>
        </div>

        {/* Modal Actions */}
        <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!selectedUser || inviteMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <UserPlusIcon className="h-3.5 w-3.5" />
            <span>{inviteMutation.isPending ? 'Sending...' : `Send ${entityType} Invite`}</span>
          </button>
        </div>
      </form>
      )}
    </Modal>
  );
}
