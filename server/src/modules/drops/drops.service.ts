import { prisma } from '../../config/prisma.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors.js';
import { buildPaginationResult, decodeCursor } from '../../utils/pagination.js';

export const createDrop = async (userId: string, content: string) => {
  const drop = await prisma.drop.create({
    data: {
      userId,
      content: content.trim(),
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          branch: true,
          college: {
            select: { name: true },
          },
        },
      },
    },
  });

  return {
    id: drop.id,
    userId: drop.userId,
    content: drop.content,
    groupId: null,
    groupName: null,
    createdAt: drop.createdAt,
    upVotes: 0,
    downVotes: 0,
    userVote: null as 'up' | 'down' | null,
    userSparkStatus: null,
    sparks: [],
    user: {
      id: drop.user.id,
      name: drop.user.name,
      avatarUrl: drop.user.avatarUrl,
      branch: drop.user.branch,
      collegeName: drop.user.college?.name || null,
    },
  };
};

export const getDrops = async (userId: string, cursor?: string, limit: number = 20, authorId?: string) => {
  const where: any = {};

  if (authorId) {
    where.userId = authorId;
  }

  if (cursor) {
    const decoded = decodeCursor(cursor);
    if (decoded && decoded.createdAt && decoded.id) {
      const cursorConditions = [
        { createdAt: { lt: new Date(decoded.createdAt) } },
        {
          createdAt: new Date(decoded.createdAt),
          id: { lt: decoded.id },
        },
      ];

      if (authorId) {
        where.AND = [
          { userId: authorId },
          { OR: cursorConditions },
        ];
        delete where.userId;
      } else {
        where.OR = cursorConditions;
      }
    }
  }

  const rawDrops = await prisma.drop.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          branch: true,
          college: {
            select: { name: true },
          },
        },
      },
      group: {
        select: {
          id: true,
          name: true,
        },
      },
      votes: {
        select: {
          id: true,
          userId: true,
          voteType: true,
          status: true,
          user: {
            select: {
              id: true,
              name: true,
              avatarUrl: true,
              branch: true,
              college: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: [
      { createdAt: 'desc' },
      { id: 'desc' },
    ],
    take: limit + 1,
  });

  const paginated = buildPaginationResult(rawDrops, limit, (item) => ({
    createdAt: item.createdAt?.toISOString() || '',
    id: item.id,
  }));

  const data = paginated.data.map((d) => {
    let upVotes = 0;
    let downVotes = 0;
    let userVote: 'up' | 'down' | null = null;
    let userSparkStatus: 'pending' | 'agreed' | 'dismissed' | null = null;

    for (const v of d.votes) {
      if (v.voteType === 'up') upVotes++;
      else if (v.voteType === 'down') downVotes++;

      if (v.userId === userId) {
        userVote = v.voteType as 'up' | 'down';
        userSparkStatus = (v.status as any) || null;
      }
    }

    const sparks = (d.userId === userId)
      ? d.votes
          .filter((v) => v.voteType === 'up')
          .map((v) => ({
            id: v.id,
            userId: v.userId,
            status: v.status as 'pending' | 'agreed' | 'dismissed',
            user: {
              id: v.user.id,
              name: v.user.name,
              avatarUrl: v.user.avatarUrl,
              branch: v.user.branch,
              collegeName: v.user.college?.name || null,
            },
          }))
      : undefined;

    return {
      id: d.id,
      userId: d.userId,
      content: d.content,
      groupId: d.groupId || null,
      groupName: d.group?.name || null,
      createdAt: d.createdAt,
      upVotes,
      downVotes,
      userVote,
      userSparkStatus,
      sparks,
      user: {
        id: d.user.id,
        name: d.user.name,
        avatarUrl: d.user.avatarUrl,
        branch: d.user.branch,
        collegeName: d.user.college?.name || null,
      },
    };
  });

  return {
    data,
    nextCursor: paginated.nextCursor,
    hasMore: paginated.hasMore,
  };
};

export const voteDrop = async (userId: string, dropId: string, rawVoteType: 'up' | 'down' | 'spark' | 'pass') => {
  const voteType: 'up' | 'down' = rawVoteType === 'spark' ? 'up' : rawVoteType === 'pass' ? 'down' : rawVoteType;
  return prisma.$transaction(async (tx) => {
    const drop = await tx.drop.findUnique({
      where: { id: dropId },
      select: { id: true, userId: true, content: true },
    });

    if (!drop) throw new NotFoundError('Drop not found');

    const existingVote = await tx.dropVote.findUnique({
      where: {
        dropId_userId: { dropId, userId },
      },
    });

    let finalUserVote: 'up' | 'down' | null = null;

    if (existingVote) {
      if (existingVote.voteType === voteType) {
        // Toggle off / remove vote
        await tx.dropVote.delete({
          where: { id: existingVote.id },
        });
        finalUserVote = null;
      } else {
        // Change vote type
        await tx.dropVote.update({
          where: { id: existingVote.id },
          data: {
            voteType,
            status: voteType === 'up' ? 'pending' : 'ignored',
          },
        });
        finalUserVote = voteType;
      }
    } else {
      // New vote
      await tx.dropVote.create({
        data: {
          dropId,
          userId,
          voteType,
          status: voteType === 'up' ? 'pending' : 'ignored',
        },
      });
      finalUserVote = voteType;
    }

    // Handle spark notification for drop owner
    if (drop.userId !== userId) {
      if (finalUserVote === 'up') {
        const voter = await tx.user.findUnique({
          where: { id: userId },
          select: { name: true },
        });
        const snippet = drop.content.slice(0, 60).trim();
        await tx.notification.upsert({
          where: {
            userId_actorId_dropId_type: {
              userId: drop.userId,
              actorId: userId,
              dropId,
              type: 'drop_spark',
            },
          },
          create: {
            userId: drop.userId,
            actorId: userId,
            dropId,
            type: 'drop_spark',
            status: 'pending',
            message: `${voter?.name || 'A student'} sparked your drop: "${snippet}${drop.content.length > 60 ? '...' : ''}"`,
          },
          update: {
            status: 'pending',
            readAt: null,
          },
        });
      } else {
        // Thumbs down (Pass) or toggle off cancels any pending notification
        await tx.notification.deleteMany({
          where: {
            userId: drop.userId,
            actorId: userId,
            dropId,
            type: 'drop_spark',
            status: 'pending',
          },
        });
      }
    }

    const votes = await tx.dropVote.findMany({
      where: { dropId },
      select: { voteType: true },
    });

    let upVotes = 0;
    let downVotes = 0;
    for (const v of votes) {
      if (v.voteType === 'up') upVotes++;
      else if (v.voteType === 'down') downVotes++;
    }

    return {
      dropId,
      userVote: finalUserVote,
      userSparkStatus: finalUserVote === 'up' ? 'pending' : null,
      upVotes,
      downVotes,
    };
  });
};

export const agreeDropSpark = async (
  ownerId: string,
  dropId: string,
  actorId: string,
  roomName?: string
) => {
  return prisma.$transaction(async (tx) => {
    const drop = await tx.drop.findUnique({
      where: { id: dropId },
      include: {
        user: { select: { id: true, name: true } },
        group: { select: { id: true, name: true } },
      },
    });

    if (!drop) throw new NotFoundError('Drop not found');
    if (drop.userId !== ownerId) {
      throw new ForbiddenError('Only the drop author can agree on sparks');
    }

    const vote = await tx.dropVote.findUnique({
      where: {
        dropId_userId: { dropId, userId: actorId },
      },
    });

    if (!vote || vote.voteType !== 'up') {
      throw new BadRequestError('This student has not sparked this drop');
    }

    let groupId = drop.groupId;

    // Verify if the referenced group still exists in the database
    if (groupId) {
      const existingGroup = await tx.group.findUnique({
        where: { id: groupId },
        select: { id: true },
      });
      if (!existingGroup) {
        groupId = null;
      }
    }

    if (!groupId) {
      // First agreed spark: create a new SparkRoom for this drop
      const trimmedSnippet = drop.content.slice(0, 28).trim();
      const defaultSparkRoomName = `Spark: ${trimmedSnippet}${drop.content.length > 28 ? '...' : ''}`;
      const finalRoomName = roomName && roomName.trim().length >= 2 ? roomName.trim() : defaultSparkRoomName;

      const newGroup = await tx.group.create({
        data: {
          name: finalRoomName,
          description: `SparkRoom created from drop: "${drop.content}"`,
          creatorId: ownerId,
          collegeId: null,
          visibility: 'global',
          maxMembers: 8,
          isCommunity: false,
          status: 'open',
        },
      });

      groupId = newGroup.id;

      // Link drop to this SparkRoom
      await tx.drop.update({
        where: { id: dropId },
        data: { groupId },
      });
    }

    // Ensure owner is admin in the SparkRoom
    await tx.groupMember.upsert({
      where: {
        groupId_userId: { groupId, userId: ownerId },
      },
      create: {
        groupId,
        userId: ownerId,
        role: 'admin',
      },
      update: {
        role: 'admin',
      },
    });

    // Add actor to the SparkRoom (same SparkRoom for all agreed users on this drop)
    await tx.groupMember.upsert({
      where: {
        groupId_userId: { groupId, userId: actorId },
      },
      create: {
        groupId,
        userId: actorId,
        role: 'member',
      },
      update: {},
    });

    // Update vote status
    await tx.dropVote.update({
      where: {
        dropId_userId: { dropId, userId: actorId },
      },
      data: { status: 'agreed' },
    });

    // Update notification status for the owner
    await tx.notification.updateMany({
      where: {
        dropId,
        actorId,
        userId: ownerId,
      },
      data: {
        status: 'agreed',
        groupId,
      },
    });

    // Notify the actor that their spark was accepted into the SparkRoom
    const owner = await tx.user.findUnique({
      where: { id: ownerId },
      select: { name: true },
    });
    const snippet = drop.content.slice(0, 60).trim();

    await tx.notification.upsert({
      where: {
        userId_actorId_dropId_type: {
          userId: actorId,
          actorId: ownerId,
          dropId,
          type: 'spark_agreed',
        },
      },
      create: {
        userId: actorId,
        actorId: ownerId,
        dropId,
        groupId,
        type: 'spark_agreed',
        status: 'agreed',
        message: `${owner?.name || 'A student'} accepted your spark! You have joined the SparkRoom for: "${snippet}${drop.content.length > 60 ? '...' : ''}"`,
      },
      update: {
        status: 'agreed',
        groupId,
        readAt: null,
      },
    });

    // Post a welcome announcement into the SparkRoom chat
    const actor = await tx.user.findUnique({
      where: { id: actorId },
      select: { name: true },
    });

    await tx.groupMessage.create({
      data: {
        groupId,
        userId: ownerId,
        content: `Welcome ${actor?.name || 'collaborator'} to the SparkRoom! Connected via drop: "${drop.content.slice(0, 100)}"`,
      },
    });

    return {
      success: true,
      groupId,
      message: 'Spark agreement confirmed! Connected in SparkRoom.',
    };
  });
};

export const dismissDropSpark = async (ownerId: string, dropId: string, actorId: string) => {
  return prisma.$transaction(async (tx) => {
    const drop = await tx.drop.findUnique({
      where: { id: dropId },
      select: { userId: true },
    });

    if (!drop) throw new NotFoundError('Drop not found');
    if (drop.userId !== ownerId) {
      throw new ForbiddenError('Only the drop author can dismiss sparks');
    }

    await tx.dropVote.updateMany({
      where: { dropId, userId: actorId },
      data: { status: 'dismissed' },
    });

    await tx.notification.updateMany({
      where: { dropId, actorId, userId: ownerId },
      data: { status: 'dismissed' },
    });

    return { success: true, message: 'Spark dismissed' };
  });
};

export const getReceivedSparks = async (userId: string) => {
  const notifications = await prisma.notification.findMany({
    where: {
      userId,
      type: { in: ['drop_spark', 'spark_agreed'] },
    },
    include: {
      actor: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          branch: true,
          yearOfStudy: true,
          college: { select: { name: true } },
        },
      },
      drop: {
        select: {
          id: true,
          content: true,
          groupId: true,
        },
      },
      group: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return notifications.map((n) => ({
    id: n.id,
    userId: n.userId,
    actorId: n.actorId,
    type: n.type,
    dropId: n.dropId,
    groupId: n.groupId || n.drop?.groupId || null,
    status: n.status,
    message: n.message,
    createdAt: n.createdAt,
    actor: {
      id: n.actor.id,
      name: n.actor.name,
      avatarUrl: n.actor.avatarUrl,
      branch: n.actor.branch,
      collegeName: n.actor.college?.name || null,
    },
    drop: n.drop ? {
      id: n.drop.id,
      content: n.drop.content,
    } : null,
    group: n.group ? {
      id: n.group.id,
      name: n.group.name,
    } : null,
  }));
};

export const deleteDrop = async (userId: string, dropId: string) => {
  const drop = await prisma.drop.findUnique({
    where: { id: dropId },
    select: { userId: true },
  });

  if (!drop) throw new NotFoundError('Drop not found');
  if (drop.userId !== userId) {
    throw new ForbiddenError('Only the author can delete this drop');
  }

  await prisma.drop.delete({
    where: { id: dropId },
  });

  return { success: true, message: 'Drop deleted successfully' };
};
