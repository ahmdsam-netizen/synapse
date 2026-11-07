import { prisma } from '../../config/prisma.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors.js';

export const createCommunity = async (
  userId: string,
  data: {
    name: string;
    description?: string | null;
    type?: 'permanent' | 'temporary';
    durationDays?: number | null;
    maxMembers?: number;
  }
) => {
  // Communities are always permanent with no expiration and default member limit of 1000
  const maxMembers = 1000;

  return prisma.$transaction(async (tx) => {
    const community = await tx.group.create({
      data: {
        name: data.name.trim(),
        description: data.description ? data.description.trim() : null,
        creatorId: userId,
        collegeId: null,
        visibility: 'global',
        maxMembers,
        expiresAt: null, // Always permanent
        isCommunity: true,
      },
    });

    await tx.groupMember.create({
      data: {
        groupId: community.id,
        userId,
        role: 'admin',
      },
    });

    return {
      ...community,
      isCommunity: true,
      is_community: true,
      isTemporary: false,
      is_temporary: false,
      expiresAt: null,
      expires_at: null,
      maxMembers,
      max_members: maxMembers,
      memberCount: 1,
      member_count: 1,
      isMember: true,
      userRole: 'admin',
    };
  });
};

export const getMyCommunities = async (userId: string) => {
  const memberships = await prisma.groupMember.findMany({
    where: {
      userId,
      group: {
        isCommunity: true,
      },
    },
    include: {
      group: {
        include: {
          _count: { select: { members: true } },
        },
      },
    },
    orderBy: { joinedAt: 'desc' },
  });

  return memberships.map((m) => ({
    id: m.group.id,
    name: m.group.name,
    description: m.group.description,
    creator_id: m.group.creatorId,
    visibility: m.group.visibility,
    maxMembers: m.group.maxMembers || 1000,
    max_members: m.group.maxMembers || 1000,
    expiresAt: null,
    expires_at: null,
    isTemporary: false,
    is_temporary: false,
    status: m.group.status,
    created_at: m.group.createdAt,
    isCommunity: true,
    is_community: true,
    memberCount: m.group._count.members,
    member_count: m.group._count.members,
    isMember: true,
    userRole: m.role,
  }));
};

export const getCommunityDetail = async (communityId: string, viewerId: string) => {
  const community = await prisma.group.findFirst({
    where: { id: communityId, isCommunity: true },
    include: {
      members: {
        include: {
          user: {
            include: { college: true },
          },
        },
        orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
      },
    },
  });

  if (!community) throw new NotFoundError('Community not found');

  const viewerMember = community.members.find((m) => m.userId === viewerId);
  const admins = community.members.filter((m) => m.role === 'admin');
  const totalAdmins = admins.length;
  const requiredVotes = Math.floor(totalAdmins / 2) + 1;

  // Fetch any active pending deletion proposal
  const activeProposal = await prisma.communityDeletionProposal.findFirst({
    where: { groupId: communityId, status: 'pending' },
    include: {
      proposer: {
        select: { id: true, name: true, avatarUrl: true },
      },
      votes: {
        include: {
          admin: {
            select: { id: true, name: true, avatarUrl: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  let formattedProposal = null;
  if (activeProposal) {
    const activeAdminIds = new Set(admins.map((a) => a.userId));
    const validVotes = activeProposal.votes.filter((v) => activeAdminIds.has(v.adminId));
    const deleteVotesCount = validVotes.filter((v) => v.vote === 'delete').length;
    const rejectVotesCount = validVotes.filter((v) => v.vote === 'reject').length;
    const viewerVote = validVotes.find((v) => v.adminId === viewerId)?.vote || null;

    const adminStatus = admins.map((a) => {
      const v = validVotes.find((vote) => vote.adminId === a.userId);
      return {
        adminId: a.userId,
        name: a.user.name,
        avatarUrl: a.user.avatarUrl,
        hasVoted: Boolean(v),
        vote: v ? (v.vote as 'delete' | 'reject') : null,
      };
    });

    formattedProposal = {
      id: activeProposal.id,
      groupId: communityId,
      proposerId: activeProposal.proposerId,
      proposerName: activeProposal.proposer.name,
      proposerAvatarUrl: activeProposal.proposer.avatarUrl,
      reason: activeProposal.reason,
      status: activeProposal.status,
      createdAt: activeProposal.createdAt,
      totalAdmins,
      requiredVotes,
      deleteVotesCount,
      rejectVotesCount,
      viewerVote,
      hasVoted: Boolean(viewerVote),
      isProposer: activeProposal.proposerId === viewerId,
      adminStatus,
    };
  }

  return {
    id: community.id,
    name: community.name,
    description: community.description,
    creator_id: community.creatorId,
    college_id: community.collegeId,
    visibility: 'global',
    maxMembers: community.maxMembers || 1000,
    max_members: community.maxMembers || 1000,
    status: community.status,
    created_at: community.createdAt,
    expiresAt: null,
    expires_at: null,
    isTemporary: false,
    is_temporary: false,
    isCommunity: true,
    is_community: true,
    viewerId,
    viewerRole: viewerMember ? viewerMember.role : null,
    isMember: Boolean(viewerMember),
    memberCount: community.members.length,
    member_count: community.members.length,
    totalAdmins,
    activeDeletionProposal: formattedProposal,
    members: community.members.map((m) => ({
      id: m.user.id,
      name: m.user.name,
      avatarUrl: m.user.avatarUrl,
      avatar_url: m.user.avatarUrl,
      role: m.role,
      joinedAt: m.joinedAt,
      joined_at: m.joinedAt,
      collegeName: m.user.college?.name || null,
      college_name: m.user.college?.name || null,
      branch: m.user.branch,
      yearOfStudy: m.user.yearOfStudy,
    })),
  };
};

export const joinCommunity = async (_communityId: string, _userId: string) => {
  throw new ForbiddenError(
    'Direct community joining is disabled. To join, submit a request via an open community posting or accept an invitation from a community administrator.'
  );
};

export const leaveCommunity = async (communityId: string, userId: string) => {
  const member = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: communityId, userId } },
  });
  if (!member) throw new NotFoundError('Not a member of this community');

  if (member.role === 'admin') {
    const adminCount = await prisma.groupMember.count({
      where: { groupId: communityId, role: 'admin' },
    });
    const totalCount = await prisma.groupMember.count({
      where: { groupId: communityId },
    });

    if (adminCount === 1 && totalCount > 1) {
      throw new BadRequestError('Please promote another member to admin before leaving');
    }
  }

  await prisma.groupMember.delete({
    where: { groupId_userId: { groupId: communityId, userId } },
  });

  return { success: true, message: 'Left community successfully' };
};

export const deleteCommunity = async (communityId: string, userId: string) => {
  const member = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: communityId, userId } },
    select: { role: true },
  });

  if (!member || member.role !== 'admin') {
    throw new ForbiddenError('Only community admins can delete this community');
  }

  const adminCount = await prisma.groupMember.count({
    where: { groupId: communityId, role: 'admin' },
  });

  if (adminCount > 1) {
    throw new BadRequestError(
      'This community has multiple administrators. Community deletion requires a proposal and majority admin approval.'
    );
  }

  await prisma.group.delete({
    where: { id: communityId },
  });

  return { success: true, deleted: true, message: 'Community deleted successfully' };
};

export const createDeletionProposal = async (
  communityId: string,
  userId: string,
  data: { reason?: string | null }
) => {
  const member = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: communityId, userId } },
    select: { role: true },
  });

  if (!member || member.role !== 'admin') {
    throw new ForbiddenError('Only community admins can propose community deletion');
  }

  const admins = await prisma.groupMember.findMany({
    where: { groupId: communityId, role: 'admin' },
    include: {
      user: {
        select: { id: true, name: true, avatarUrl: true },
      },
    },
  });

  const totalAdmins = admins.length;

  // If there's only 1 admin, delete directly
  if (totalAdmins <= 1) {
    await prisma.group.delete({
      where: { id: communityId },
    });
    return {
      success: true,
      deleted: true,
      message: 'Community deleted successfully',
      proposal: null,
    };
  }

  // Check if an active pending proposal already exists
  const existing = await prisma.communityDeletionProposal.findFirst({
    where: { groupId: communityId, status: 'pending' },
  });
  if (existing) {
    throw new BadRequestError('An active deletion proposal already exists for this community');
  }

  const reason = data.reason?.trim() || 'Admin proposed deleting this community.';
  const requiredVotes = Math.floor(totalAdmins / 2) + 1;
  const proposerUser = admins.find((a) => a.userId === userId)?.user;

  const proposal = await prisma.communityDeletionProposal.create({
    data: {
      groupId: communityId,
      proposerId: userId,
      reason,
      status: 'pending',
    },
    include: {
      proposer: {
        select: { id: true, name: true, avatarUrl: true },
      },
    },
  });

  // Automatically record proposer vote as 'delete'
  await prisma.communityDeletionVote.create({
    data: {
      proposalId: proposal.id,
      adminId: userId,
      vote: 'delete',
    },
  });

  // Post announcement to community chat
  await prisma.groupMessage.create({
    data: {
      groupId: communityId,
      userId,
      content: `[ADMIN NOTICE]: ${proposerUser?.name || 'An admin'} posted a proposal to delete this community. Reason: "${reason}". Admin majority approval required (1 of ${requiredVotes} votes recorded).`,
    },
  });

  return {
    success: true,
    deleted: false,
    message: `Deletion proposal submitted. Awaiting majority admin approval (1 of ${requiredVotes} votes recorded).`,
    proposal: {
      id: proposal.id,
      groupId: communityId,
      proposerId: userId,
      proposerName: proposerUser?.name,
      proposerAvatarUrl: proposerUser?.avatarUrl,
      reason: proposal.reason,
      status: 'pending',
      createdAt: proposal.createdAt,
      totalAdmins,
      requiredVotes,
      deleteVotesCount: 1,
      rejectVotesCount: 0,
      viewerVote: 'delete',
      hasVoted: true,
      isProposer: true,
      adminStatus: admins.map((a) => ({
        adminId: a.userId,
        name: a.user.name,
        avatarUrl: a.user.avatarUrl,
        hasVoted: a.userId === userId,
        vote: a.userId === userId ? 'delete' : null,
      })),
    },
  };
};

export const getActiveDeletionProposal = async (communityId: string, viewerId: string) => {
  const member = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: communityId, userId: viewerId } },
  });
  if (!member) throw new ForbiddenError('You are not a member of this community');

  const admins = await prisma.groupMember.findMany({
    where: { groupId: communityId, role: 'admin' },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });
  const totalAdmins = admins.length;
  const requiredVotes = Math.floor(totalAdmins / 2) + 1;

  const proposal = await prisma.communityDeletionProposal.findFirst({
    where: { groupId: communityId, status: 'pending' },
    include: {
      proposer: { select: { id: true, name: true, avatarUrl: true } },
      votes: {
        include: { admin: { select: { id: true, name: true, avatarUrl: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!proposal) {
    return { proposal: null };
  }

  const activeAdminIds = new Set(admins.map((a) => a.userId));
  const validVotes = proposal.votes.filter((v) => activeAdminIds.has(v.adminId));
  const deleteVotesCount = validVotes.filter((v) => v.vote === 'delete').length;
  const rejectVotesCount = validVotes.filter((v) => v.vote === 'reject').length;
  const viewerVote = validVotes.find((v) => v.adminId === viewerId)?.vote || null;

  return {
    proposal: {
      id: proposal.id,
      groupId: communityId,
      proposerId: proposal.proposerId,
      proposerName: proposal.proposer.name,
      proposerAvatarUrl: proposal.proposer.avatarUrl,
      reason: proposal.reason,
      status: proposal.status,
      createdAt: proposal.createdAt,
      totalAdmins,
      requiredVotes,
      deleteVotesCount,
      rejectVotesCount,
      viewerVote,
      hasVoted: Boolean(viewerVote),
      isProposer: proposal.proposerId === viewerId,
      adminStatus: admins.map((a) => {
        const v = validVotes.find((vote) => vote.adminId === a.userId);
        return {
          adminId: a.userId,
          name: a.user.name,
          avatarUrl: a.user.avatarUrl,
          hasVoted: Boolean(v),
          vote: v ? (v.vote as 'delete' | 'reject') : null,
        };
      }),
    },
  };
};

export const voteOnDeletionProposal = async (
  communityId: string,
  proposalId: string,
  userId: string,
  vote: 'delete' | 'reject'
) => {
  const member = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: communityId, userId } },
    select: { role: true },
  });

  if (!member || member.role !== 'admin') {
    throw new ForbiddenError('Only community admins can vote on community deletion');
  }

  const proposal = await prisma.communityDeletionProposal.findUnique({
    where: { id: proposalId },
    include: {
      votes: true,
      proposer: { select: { id: true, name: true } },
    },
  });

  if (!proposal || proposal.groupId !== communityId) {
    throw new NotFoundError('Deletion proposal not found');
  }

  if (proposal.status !== 'pending') {
    throw new BadRequestError('This deletion proposal is no longer pending');
  }

  const existingVote = proposal.votes.find((v) => v.adminId === userId);
  if (existingVote) {
    throw new BadRequestError('You have already cast your vote on this deletion proposal');
  }

  // Record vote
  await prisma.communityDeletionVote.create({
    data: {
      proposalId,
      adminId: userId,
      vote,
    },
  });

  const admins = await prisma.groupMember.findMany({
    where: { groupId: communityId, role: 'admin' },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });

  const activeAdminIds = new Set(admins.map((a) => a.userId));
  const totalAdmins = admins.length;
  const requiredVotes = Math.floor(totalAdmins / 2) + 1;

  const allVotes = await prisma.communityDeletionVote.findMany({
    where: { proposalId },
  });

  const validVotes = allVotes.filter((v) => activeAdminIds.has(v.adminId));
  const deleteVotesCount = validVotes.filter((v) => v.vote === 'delete').length;
  const rejectVotesCount = validVotes.filter((v) => v.vote === 'reject').length;
  const voterUser = admins.find((a) => a.userId === userId)?.user;

  // Check if majority of admins say community should be deleted:
  if (deleteVotesCount >= requiredVotes) {
    // Delete the community immediately upon reaching majority
    await prisma.communityDeletionProposal.update({
      where: { id: proposalId },
      data: { status: 'approved' },
    });

    await prisma.group.delete({
      where: { id: communityId },
    });

    return {
      success: true,
      deleted: true,
      message: `Majority admin approval reached (${deleteVotesCount} of ${totalAdmins} admins voted to delete). Community has been deleted.`,
    };
  }

  // Check if majority can never be reached due to rejections
  const maxPossibleDeleteVotes = totalAdmins - rejectVotesCount;
  if (maxPossibleDeleteVotes < requiredVotes) {
    await prisma.communityDeletionProposal.update({
      where: { id: proposalId },
      data: { status: 'rejected' },
    });

    await prisma.groupMessage.create({
      data: {
        groupId: communityId,
        userId,
        content: `[ADMIN NOTICE]: Community deletion proposal was rejected by admin vote (${rejectVotesCount} admins voted against).`,
      },
    });

    return {
      success: true,
      deleted: false,
      status: 'rejected',
      message: `Vote recorded. Community deletion proposal has been rejected (${rejectVotesCount} admins voted against).`,
    };
  }

  // Proposal still pending more votes
  await prisma.groupMessage.create({
    data: {
      groupId: communityId,
      userId,
      content: `[ADMIN NOTICE]: ${voterUser?.name || 'An admin'} voted ${vote === 'delete' ? 'TO DELETE' : 'TO KEEP'}. Status: ${deleteVotesCount} of ${requiredVotes} approvals to delete.`,
    },
  });

  return {
    success: true,
    deleted: false,
    status: 'pending',
    deleteVotesCount,
    rejectVotesCount,
    requiredVotes,
    totalAdmins,
    message: `Vote recorded. Current status: ${deleteVotesCount} of ${requiredVotes} approvals needed to delete.`,
  };
};

export const cancelDeletionProposal = async (
  communityId: string,
  proposalId: string,
  userId: string
) => {
  const proposal = await prisma.communityDeletionProposal.findUnique({
    where: { id: proposalId },
    include: { proposer: { select: { id: true, name: true } } },
  });

  if (!proposal || proposal.groupId !== communityId) {
    throw new NotFoundError('Deletion proposal not found');
  }

  if (proposal.status !== 'pending') {
    throw new BadRequestError('This deletion proposal is no longer pending');
  }

  if (proposal.proposerId !== userId) {
    throw new ForbiddenError('Only the admin who created the deletion proposal can cancel it');
  }

  await prisma.communityDeletionProposal.update({
    where: { id: proposalId },
    data: { status: 'cancelled' },
  });

  await prisma.groupMessage.create({
    data: {
      groupId: communityId,
      userId,
      content: `[ADMIN NOTICE]: Community deletion proposal was cancelled by ${proposal.proposer.name || 'proposer'}.`,
    },
  });

  return { success: true, message: 'Deletion proposal cancelled successfully' };
};
