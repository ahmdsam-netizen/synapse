import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Dialog, DialogPanel, DialogTitle, DialogBackdrop, TabGroup, TabList, Tab, TabPanels, TabPanel } from '@headlessui/react';
import {
  XMarkIcon,
  TrashIcon,
  GlobeAltIcon,
  UsersIcon,
  ShieldCheckIcon,
  InformationCircleIcon,
  UserPlusIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import { communitiesApi } from '../../api/communities';
import { groupsApi } from '../../api/groups';
import { boardsApi } from '../../api/boards';
import { MemberList } from '../groups/MemberList';
import { GroupChat } from '../chat/GroupChat';
import { AdminRequestQueue } from '../board/AdminRequestQueue';
import { CreatePostingOnlyModal } from '../board/CreatePostingOnlyModal';
import { JoinRequestModal } from '../board/JoinRequestModal';
import { InviteMemberModal } from './InviteMemberModal';
import { Modal } from '../shared/Modal';
import { formatDate } from '../../lib/utils';

interface CommunityDetailProps {
  communityId: string;
  onClose: () => void;
}

export function CommunityDetail({ communityId, onClose }: CommunityDetailProps) {
  const queryClient = useQueryClient();
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [isProposeDeleteOpen, setIsProposeDeleteOpen] = useState(false);
  const [deletionReason, setDeletionReason] = useState('');
  const [isConfirmLeaveOpen, setIsConfirmLeaveOpen] = useState(false);
  const [isCreatePostingOpen, setIsCreatePostingOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [selectedPostingForJoin, setSelectedPostingForJoin] = useState<any | null>(null);

  const { data: commData, isPending } = useQuery({
    queryKey: ['communities', communityId],
    queryFn: () => communitiesApi.getDetail(communityId),
    enabled: !!communityId,
  });

  const { data: communityPostingsData } = useQuery({
    queryKey: ['community-postings', communityId],
    queryFn: async () => {
      const res = await boardsApi.getGlobal({ limit: 50 });
      const items: any[] = (res.data as any)?.data || (res.data as any) || [];
      return items.filter((p: any) => p.groupId === communityId || p.group_id === communityId);
    },
    enabled: !!communityId,
  });

  const { data: myRequestsData } = useQuery({
    queryKey: ['my-requests'],
    queryFn: () => boardsApi.getMyRequests(),
  });

  const myRequests: any[] = (myRequestsData?.data as any)?.data || myRequestsData?.data || [];

  const community: any = (commData?.data as any)?.data || commData?.data;
  const currentUserRole =
    community?.viewerRole || (community?.members || []).find((m: any) => m.id === community?.viewerId)?.role;
  const isMember = community?.isMember ?? !!currentUserRole;
  const memberCount = community?.memberCount ?? community?.members?.length ?? 1;
  const communityPostings = communityPostingsData || [];

  const totalAdmins =
    community?.totalAdmins ?? (community?.members || []).filter((m: any) => m.role === 'admin').length ?? 1;
  const isMultipleAdmins = totalAdmins > 1;
  const activeProposal = community?.activeDeletionProposal;

  const leaveMutation = useMutation({
    mutationFn: () => communitiesApi.leave(communityId),
    onSuccess: () => {
      toast.success('Left community');
      queryClient.invalidateQueries({ queryKey: ['communities', communityId] });
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      queryClient.invalidateQueries({ queryKey: ['communities', 'me'] });
      setIsConfirmLeaveOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to leave community');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => communitiesApi.deleteCommunity(communityId),
    onSuccess: () => {
      toast.success('Community deleted');
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      queryClient.invalidateQueries({ queryKey: ['communities', 'me'] });
      setIsConfirmDeleteOpen(false);
      onClose();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to delete community');
    },
  });

  const proposeDeleteMutation = useMutation({
    mutationFn: (reason: string) => communitiesApi.createDeletionProposal(communityId, { reason }),
    onSuccess: (res) => {
      if (res.data.deleted) {
        toast.success(res.data.message || 'Community deleted successfully');
        queryClient.invalidateQueries({ queryKey: ['communities'] });
        queryClient.invalidateQueries({ queryKey: ['communities', 'me'] });
        setIsProposeDeleteOpen(false);
        onClose();
      } else {
        toast.success(res.data.message || 'Deletion proposal posted');
        queryClient.invalidateQueries({ queryKey: ['communities', communityId] });
        queryClient.invalidateQueries({ queryKey: ['communities'] });
        setIsProposeDeleteOpen(false);
        setDeletionReason('');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to submit deletion proposal');
    },
  });

  const voteProposalMutation = useMutation({
    mutationFn: ({ proposalId, vote }: { proposalId: string; vote: 'delete' | 'reject' }) =>
      communitiesApi.voteDeletionProposal(communityId, proposalId, vote),
    onSuccess: (res) => {
      if (res.data.deleted) {
        toast.success(res.data.message || 'Majority approval reached. Community deleted.');
        queryClient.invalidateQueries({ queryKey: ['communities'] });
        queryClient.invalidateQueries({ queryKey: ['communities', 'me'] });
        onClose();
      } else {
        toast.success(res.data.message || 'Vote recorded');
        queryClient.invalidateQueries({ queryKey: ['communities', communityId] });
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to record vote');
    },
  });

  const cancelProposalMutation = useMutation({
    mutationFn: (proposalId: string) => communitiesApi.cancelDeletionProposal(communityId, proposalId),
    onSuccess: (res) => {
      toast.success(res.data.message || 'Proposal cancelled');
      queryClient.invalidateQueries({ queryKey: ['communities', communityId] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to cancel proposal');
    },
  });

  const promoteMutation = useMutation({
    mutationFn: (userId: string) => groupsApi.promoteMember(communityId, userId),
    onSuccess: () => {
      toast.success('Member promoted to admin');
      queryClient.invalidateQueries({ queryKey: ['communities', communityId] });
    },
    onError: () => toast.error('Failed to promote member'),
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => groupsApi.removeMember(communityId, userId),
    onSuccess: () => {
      toast.success('Member removed');
      queryClient.invalidateQueries({ queryKey: ['communities', communityId] });
      queryClient.invalidateQueries({ queryKey: ['communities'] });
    },
    onError: () => toast.error('Failed to remove member'),
  });

  const handleDeleteButtonClick = () => {
    if (activeProposal) {
      toast('A deletion proposal is already in progress for this community.');
    } else if (isMultipleAdmins) {
      setIsProposeDeleteOpen(true);
    } else {
      setIsConfirmDeleteOpen(true);
    }
  };

  return (
    <Dialog open={true} onClose={onClose} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/50 transition-opacity" />
      <div className="fixed inset-0 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden">
          <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10 sm:pl-16">
            <DialogPanel className="pointer-events-auto w-screen max-w-2xl transform transition data-[closed]:translate-x-full data-[enter]:duration-500 data-[leave]:duration-500 data-[enter]:ease-in-out data-[leave]:ease-in-out">
              <div className="flex h-full flex-col overflow-y-scroll bg-white shadow-xl">
                <div className="px-4 py-6 sm:px-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <DialogTitle className="text-xl font-semibold leading-6 text-gray-900">
                        {isPending ? 'Loading...' : community?.name}
                      </DialogTitle>
                      <p className="mt-1 text-xs text-gray-500">
                        Permanent Global Student Community
                      </p>
                    </div>

                    <div className="ml-3 flex h-7 items-center gap-2">
                      {currentUserRole === 'admin' && (
                        <button
                          type="button"
                          onClick={handleDeleteButtonClick}
                          title={isMultipleAdmins ? 'Propose Community Deletion' : 'Delete Community'}
                          className="rounded-md p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 focus:outline-none transition-colors cursor-pointer"
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      )}
                      <button
                        type="button"
                        className="rounded-md bg-white text-gray-400 hover:text-gray-500 focus:outline-none cursor-pointer"
                        onClick={onClose}
                      >
                        <span className="sr-only">Close panel</span>
                        <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {!isPending && community && (
                    <>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-800">
                          <GlobeAltIcon className="h-3.5 w-3.5 text-gray-500" />
                          Global
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-800 border border-primary-200">
                          <ShieldCheckIcon className="h-3.5 w-3.5 text-primary-600" />
                          Permanent
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-gray-600">
                          <UsersIcon className="h-3.5 w-3.5 text-gray-400" />
                          {memberCount} {memberCount === 1 ? 'Member' : 'Members'}
                        </span>
                        <span className="inline-flex items-center text-xs text-gray-500">
                          ({totalAdmins} {totalAdmins === 1 ? 'Admin' : 'Admins'})
                        </span>
                      </div>

                      {/* Active Deletion Proposal Banner */}
                      {activeProposal && (
                        <div className="mt-4 rounded-lg border border-red-200 bg-red-50/70 p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <ExclamationTriangleIcon className="h-5 w-5 text-red-600 shrink-0" />
                              <h4 className="text-sm font-semibold text-red-950">
                                Community Deletion Proposal in Progress
                              </h4>
                            </div>
                            <span className="inline-flex items-center rounded-md bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                              {activeProposal.deleteVotesCount} / {activeProposal.requiredVotes} Approvals
                            </span>
                          </div>

                          <div className="text-xs text-red-900 space-y-1">
                            <p>
                              <span className="font-semibold">Proposed by:</span> {activeProposal.proposerName || 'An administrator'} on {formatDate(activeProposal.createdAt)}
                            </p>
                            {activeProposal.reason && (
                              <p className="italic bg-white/80 p-2.5 rounded-md border border-red-100 text-gray-800">
                                "{activeProposal.reason}"
                              </p>
                            )}
                            <p className="text-gray-600">
                              To delete this community, a majority of administrators must vote to delete. Required for majority: {activeProposal.requiredVotes} of {activeProposal.totalAdmins} admins.
                            </p>
                          </div>

                          {/* Admin Voting Status Breakdown */}
                          {activeProposal.adminStatus && activeProposal.adminStatus.length > 0 && (
                            <div className="pt-2 border-t border-red-100">
                              <div className="text-[11px] font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                                Administrator Votes ({activeProposal.deleteVotesCount} of {activeProposal.totalAdmins} Voted to Delete)
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {activeProposal.adminStatus.map((admin: any) => (
                                  <div
                                    key={admin.adminId}
                                    className="flex items-center justify-between rounded-md bg-white border border-gray-200 px-2.5 py-1.5 text-xs"
                                  >
                                    <span className="font-medium text-gray-800 truncate mr-2">
                                      {admin.name || 'Admin'}
                                    </span>
                                    {admin.vote === 'delete' ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                                        <CheckCircleIcon className="h-3.5 w-3.5 text-red-600" />
                                        Voted Delete
                                      </span>
                                    ) : admin.vote === 'reject' ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-600">
                                        <XCircleIcon className="h-3.5 w-3.5 text-gray-500" />
                                        Voted Keep
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-gray-400 font-medium">
                                        Awaiting Vote
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Voting action controls for Admins */}
                          {currentUserRole === 'admin' && (
                            <div className="pt-2 border-t border-red-100 flex items-center justify-between flex-wrap gap-2">
                              {!activeProposal.hasVoted ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={voteProposalMutation.isPending}
                                    onClick={() =>
                                      voteProposalMutation.mutate({
                                        proposalId: activeProposal.id,
                                        vote: 'delete',
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <TrashIcon className="h-3.5 w-3.5" />
                                    <span>Vote to Delete Community</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={voteProposalMutation.isPending}
                                    onClick={() =>
                                      voteProposalMutation.mutate({
                                        proposalId: activeProposal.id,
                                        vote: 'reject',
                                      })
                                    }
                                    className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <span>Vote to Keep Community</span>
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-gray-600 font-medium">
                                  Your vote: <strong className="capitalize text-gray-900">{activeProposal.viewerVote === 'delete' ? 'Delete' : 'Keep'}</strong>. Awaiting remaining administrators.
                                </span>
                              )}

                              {activeProposal.isProposer && (
                                <button
                                  type="button"
                                  disabled={cancelProposalMutation.isPending}
                                  onClick={() => cancelProposalMutation.mutate(activeProposal.id)}
                                  className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
                                >
                                  Cancel Proposal
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <p className="mt-4 text-sm text-gray-600 leading-relaxed">
                        {community.description || 'No description provided.'}
                      </p>

                      {/* Community Information Section */}
                      <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600 space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-gray-800">
                          <InformationCircleIcon className="h-4 w-4 text-primary-700" />
                          <span>Community Information</span>
                        </div>
                        <p>
                          Open student network across institutions. Communities are permanent collaborative spaces with a default limit of 1,000 members.
                        </p>
                      </div>

                      <div className="mt-4 flex items-center gap-3 pt-2">
                        {isMember ? (
                          <div className="flex items-center gap-3 flex-wrap">
                            <span className="inline-flex items-center rounded-lg bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-800 border border-primary-200">
                              {currentUserRole === 'admin' ? 'Community Admin' : 'Member'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setIsInviteModalOpen(true)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors cursor-pointer"
                            >
                              <UserPlusIcon className="h-3.5 w-3.5" />
                              <span>Invite Member</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsConfirmLeaveOpen(true)}
                              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                            >
                              Leave Community
                            </button>
                          </div>
                        ) : (
                          <div className="w-full rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-amber-950">
                              <InformationCircleIcon className="h-4 w-4 text-amber-700 shrink-0" />
                              <span>Membership by Application or Invitation</span>
                            </div>
                            <p className="text-amber-800 leading-relaxed">
                              Direct joining is disabled for communities. To join, explore active postings in the <span className="font-semibold text-amber-950">Postings</span> tab and submit a join request, or receive an invitation directly from a community administrator.
                            </p>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {!isPending && community && (
                  <TabGroup className="flex flex-1 flex-col">
                    <div className="border-b border-gray-200 px-4 sm:px-6">
                      <TabList className="-mb-px flex space-x-8">
                        {['Members', 'Postings', ...(currentUserRole === 'admin' ? ['Requests'] : []), 'Chat'].map((tab) => (
                          <Tab
                            key={tab}
                            className="whitespace-nowrap border-b-2 border-transparent px-1 py-4 text-sm font-medium text-gray-500 hover:border-gray-300 hover:text-gray-700 data-[selected]:border-primary-500 data-[selected]:text-primary-600 outline-none cursor-pointer"
                          >
                            {tab}
                          </Tab>
                        ))}
                      </TabList>
                    </div>

                    <TabPanels className="flex-1 overflow-y-auto p-4 sm:p-6">
                      <TabPanel>
                        {isMember && (
                          <div className="mb-4 flex items-center justify-between pb-3 border-b border-gray-100">
                            <div>
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-700">Community Members</h4>
                              <p className="text-[11px] text-gray-500">
                                {currentUserRole === 'admin'
                                  ? 'Invite connected peers or other students to join'
                                  : `${memberCount} verified ${memberCount === 1 ? 'member' : 'members'} collaborating`}
                              </p>
                            </div>
                            {currentUserRole === 'admin' && (
                              <button
                                type="button"
                                onClick={() => setIsInviteModalOpen(true)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors cursor-pointer"
                              >
                                <UserPlusIcon className="h-3.5 w-3.5" />
                                <span>Invite Member</span>
                              </button>
                            )}
                          </div>
                        )}
                        <MemberList
                          members={community.members || []}
                          currentUserRole={currentUserRole}
                          onPromote={(userId) => promoteMutation.mutate(userId)}
                          onRemove={(userId) => removeMutation.mutate(userId)}
                        />
                      </TabPanel>

                      <TabPanel>
                        <div className="space-y-4">
                          {currentUserRole === 'admin' && (
                            <button
                              type="button"
                              onClick={() => setIsCreatePostingOpen(true)}
                              className="w-full rounded-lg border-2 border-dashed border-gray-300 p-4 text-center text-sm font-medium text-gray-600 hover:border-gray-400 hover:text-gray-900 cursor-pointer"
                            >
                              + Create Community Posting
                            </button>
                          )}
                          {communityPostings.map((p: any) => {
                            const isRequested = myRequests.some(
                              (r: any) =>
                                (r.postingId === p.id || r.posting_id === p.id) &&
                                r.status === 'pending'
                            );
                            const isApproved = myRequests.some(
                              (r: any) =>
                                (r.postingId === p.id || r.posting_id === p.id) &&
                                r.status === 'approved'
                            );

                            return (
                              <div key={p.id} className="rounded-lg border border-gray-200 p-4 space-y-2 bg-white">
                                <div className="flex items-center justify-between">
                                  <h4 className="font-semibold text-gray-900">{p.title}</h4>
                                  <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 capitalize">
                                    {p.community || 'project'}
                                  </span>
                                </div>
                                {p.description && <p className="text-sm text-gray-600 leading-relaxed">{p.description}</p>}
                                {p.rolesNeeded && p.rolesNeeded.length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-1">
                                    {p.rolesNeeded.map((r: string) => (
                                      <span key={r} className="rounded-md bg-primary-50 px-2 py-0.5 text-xs font-medium text-primary-800 border border-primary-200">
                                        {r}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <div className="pt-2 flex items-center justify-between border-t border-gray-100 mt-2">
                                  <span className="text-xs text-gray-400">
                                    {p.slotsTotal ? `${p.slotsFilled || 0}/${p.slotsTotal} filled` : 'Recruiting'}
                                  </span>
                                  {isMember ? (
                                    <span className="text-xs font-semibold text-primary-700 bg-primary-50 px-2.5 py-1 rounded-md border border-primary-200">
                                      Member
                                    </span>
                                  ) : isRequested ? (
                                    <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                                      Request Sent (Pending)
                                    </span>
                                  ) : isApproved ? (
                                    <span className="text-xs font-semibold text-green-800 bg-green-50 px-2.5 py-1 rounded-md border border-green-200">
                                      Approved
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedPostingForJoin(p)}
                                      className="inline-flex items-center rounded-lg bg-primary-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors cursor-pointer"
                                    >
                                      Request to Join via Post
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                          {communityPostings.length === 0 && (
                            <div className="rounded-lg border border-gray-200 bg-gray-50 p-8 text-center">
                              <p className="text-sm font-semibold text-gray-900">No active postings for this community yet</p>
                              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                                Users join communities by submitting requests to open postings. Once an admin creates a posting, students can apply here.
                              </p>
                            </div>
                          )}
                        </div>
                      </TabPanel>

                      {currentUserRole === 'admin' && (
                        <TabPanel>
                          <AdminRequestQueue groupId={communityId} />
                        </TabPanel>
                      )}

                      <TabPanel>
                        <GroupChat
                          groupId={communityId}
                          isMember={isMember}
                          groupName={community?.name}
                        />
                      </TabPanel>
                    </TabPanels>
                  </TabGroup>
                )}
              </div>
            </DialogPanel>
          </div>
        </div>
      </div>

      {/* Sole admin direct delete confirmation modal */}
      {isConfirmDeleteOpen && (
        <Modal
          open={isConfirmDeleteOpen}
          onClose={() => setIsConfirmDeleteOpen(false)}
          title="Delete Community"
        >
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to delete <span className="font-semibold text-gray-900">{community?.name}</span>? You are the sole administrator of this community. All members, postings, and records will be permanently removed. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmDeleteOpen(false)}
                disabled={deleteMutation.isPending}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-red-500 disabled:opacity-50 cursor-pointer"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete Community'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Multi-admin deletion proposal submission modal */}
      {isProposeDeleteOpen && (
        <Modal
          open={isProposeDeleteOpen}
          onClose={() => setIsProposeDeleteOpen(false)}
          title="Propose Community Deletion"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              proposeDeleteMutation.mutate(deletionReason);
            }}
            className="space-y-4"
          >
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-amber-950">
                <InformationCircleIcon className="h-4 w-4 text-amber-700 shrink-0" />
                <span>Majority Administrator Approval Required</span>
              </div>
              <p>
                This community currently has <span className="font-semibold">{totalAdmins} administrators</span>. Under platform governance, community deletion requires majority approval ({Math.floor(totalAdmins / 2) + 1} approvals required).
              </p>
              <p>
                Submitting this proposal will post a deletion notice to the community and notify all administrators to vote. Once a majority votes to delete, the community will be permanently removed.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-900 mb-1">
                Reason for Deletion (Optional)
              </label>
              <textarea
                rows={3}
                value={deletionReason}
                onChange={(e) => setDeletionReason(e.target.value)}
                placeholder="State why this community should be deleted (e.g. Project concluded, merged into another team)..."
                className="block w-full rounded-lg border border-gray-300 py-2 px-3 text-gray-900 shadow-xs focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600 text-xs"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsProposeDeleteOpen(false)}
                disabled={proposeDeleteMutation.isPending}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={proposeDeleteMutation.isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {proposeDeleteMutation.isPending ? 'Posting Proposal...' : 'Send Deletion Post'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isConfirmLeaveOpen && (
        <Modal
          open={isConfirmLeaveOpen}
          onClose={() => setIsConfirmLeaveOpen(false)}
          title="Leave Community"
        >
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to leave <span className="font-semibold text-gray-900">{community?.name}</span>?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmLeaveOpen(false)}
                disabled={leaveMutation.isPending}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => leaveMutation.mutate()}
                disabled={leaveMutation.isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-red-500 disabled:opacity-50 cursor-pointer"
              >
                {leaveMutation.isPending ? 'Leaving...' : 'Leave Community'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {isCreatePostingOpen && currentUserRole === 'admin' && (
        <CreatePostingOnlyModal
          open={isCreatePostingOpen}
          onClose={() => {
            setIsCreatePostingOpen(false);
            queryClient.invalidateQueries({ queryKey: ['community-postings', communityId] });
          }}
          initialCommunityId={communityId}
          initialGroupId={communityId}
        />
      )}

      {selectedPostingForJoin && (
        <JoinRequestModal
          open={Boolean(selectedPostingForJoin)}
          onClose={() => setSelectedPostingForJoin(null)}
          posting={selectedPostingForJoin}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['my-requests'] });
            queryClient.invalidateQueries({ queryKey: ['community-postings', communityId] });
            setSelectedPostingForJoin(null);
          }}
        />
      )}

      {isInviteModalOpen && currentUserRole === 'admin' && (
        <InviteMemberModal
          open={isInviteModalOpen}
          onClose={() => setIsInviteModalOpen(false)}
          groupId={communityId}
          groupName={community?.name || 'Community'}
          isCommunity={true}
          isAdmin={true}
          existingMemberIds={(community?.members || []).map((m: any) => m.id)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['communities', communityId] });
          }}
        />
      )}
    </Dialog>
  );
}
