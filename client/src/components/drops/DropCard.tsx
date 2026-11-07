import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  BoltIcon as BoltOutline,
  XMarkIcon,
  TrashIcon,
  ChatBubbleLeftRightIcon,
  UserPlusIcon,
} from '@heroicons/react/24/outline';
import {
  BoltIcon as BoltSolid,
} from '@heroicons/react/24/solid';
import { Drop } from '../../types';
import { timeAgo, getInitials, cn } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';
import { dropsApi } from '../../api/drops';
import { Modal } from '../shared/Modal';
import { NameSparkRoomModal } from './NameSparkRoomModal';

interface DropCardProps {
  drop: Drop;
  onVote: (dropId: string, voteType: 'up' | 'down' | 'spark' | 'pass') => void;
  onDelete?: (dropId: string) => void;
  onOpenSparkRoom?: (groupId: string) => void;
  isVoting?: boolean;
}

export function DropCard({ drop, onVote, onDelete, onOpenSparkRoom, isVoting }: DropCardProps) {
  const { user: currentUser } = useAuth();
  const isOwner = currentUser?.id === drop.userId;
  const [isSparksModalOpen, setIsSparksModalOpen] = useState(false);
  const queryClient = useQueryClient();

  const authorName = drop.user?.name || 'Anonymous Student';
  const collegeName = drop.user?.collegeName || drop.user?.college?.name || '';
  const branch = drop.user?.branch || '';
  const metaSubtitle = [branch, collegeName].filter(Boolean).join(' • ');

  const sparks = drop.sparks || [];
  const pendingSparksCount = sparks.filter((s) => s.status === 'pending').length;

  const [sparkToName, setSparkToName] = useState<{
    actorId: string;
    actorName: string;
  } | null>(null);

  const agreeMutation = useMutation({
    mutationFn: ({ actorId, roomName }: { actorId: string; roomName?: string }) =>
      dropsApi.agreeSpark(drop.id, actorId, roomName),
    onSuccess: (res) => {
      toast.success('Spark agreed! Connected in SparkRoom.');
      queryClient.invalidateQueries({ queryKey: ['drops'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['groups', 'me'] });
      queryClient.invalidateQueries({ queryKey: ['drop-sparks'] });
      setSparkToName(null);
      setIsSparksModalOpen(false);
      const newGroupId = res.data?.data?.groupId;
      if (newGroupId && onOpenSparkRoom) {
        onOpenSparkRoom(newGroupId);
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to agree on spark');
    },
  });

  const handleAgreeClick = (actorId: string, actorName: string) => {
    if (drop.groupId) {
      agreeMutation.mutate({ actorId });
    } else {
      setIsSparksModalOpen(false);
      setSparkToName({ actorId, actorName });
    }
  };

  const dismissMutation = useMutation({
    mutationFn: (actorId: string) => dropsApi.dismissSpark(drop.id, actorId),
    onSuccess: () => {
      toast.success('Spark dismissed');
      queryClient.invalidateQueries({ queryKey: ['drops'] });
      queryClient.invalidateQueries({ queryKey: ['drop-sparks'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to dismiss spark');
    },
  });

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 transition-colors hover:border-gray-300">
      <div className="flex items-start justify-between gap-3">
        {/* Author Header */}
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 border border-primary-200 text-primary-800 font-bold text-xs">
            {getInitials(authorName)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-semibold text-gray-900 text-sm truncate">{authorName}</h4>
              <span className="text-xs text-gray-400 font-medium shrink-0">
                {timeAgo(drop.createdAt)}
              </span>
            </div>
            {metaSubtitle && (
              <p className="text-xs text-gray-500 truncate">{metaSubtitle}</p>
            )}
          </div>
        </div>

        {/* Delete action if owner */}
        {isOwner && onDelete && (
          <button
            type="button"
            onClick={() => onDelete(drop.id)}
            title="Delete Drop"
            className="rounded-lg p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Content */}
      <div className="mt-3.5">
        <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap break-words">
          {drop.content}
        </p>
      </div>

      {/* Active SparkRoom Link if group created */}
      {drop.groupId && (isOwner || drop.userSparkStatus === 'agreed') && (
        <div className="mt-3.5 flex items-center justify-between rounded-lg bg-primary-50/70 border border-primary-200 px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs text-primary-900 font-medium">
            <ChatBubbleLeftRightIcon className="h-4 w-4 text-primary-700 shrink-0" />
            <span className="truncate">SparkRoom: {drop.groupName || 'Discussion Room'}</span>
          </div>
          {onOpenSparkRoom && (
            <button
              type="button"
              onClick={() => onOpenSparkRoom(drop.groupId!)}
              className="inline-flex items-center gap-1 rounded-md bg-primary-600 px-2.5 py-1 text-xs font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors cursor-pointer shrink-0"
            >
              Open Chat
            </button>
          )}
        </div>
      )}

      {drop.groupId && !isOwner && drop.userSparkStatus !== 'agreed' && (
        <div className="mt-3.5 flex items-center justify-between rounded-lg bg-gray-50 border border-gray-200 px-3.5 py-2 text-xs text-gray-600">
          <div className="flex items-center gap-2">
            <ChatBubbleLeftRightIcon className="h-4 w-4 text-gray-500 shrink-0" />
            <span className="font-medium text-gray-800">Active SparkRoom formed</span>
          </div>
          <span className="text-[11px] text-gray-500">
            {drop.userVote === 'up' ? 'Pending owner agreement' : 'Spark this drop to connect'}
          </span>
        </div>
      )}

      {/* Footer Voting & Sparks Actions */}
      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
        <div className="flex items-center gap-2">
          {/* Spark (Thumbs Up) Button */}
          <button
            type="button"
            disabled={isVoting}
            onClick={() => onVote(drop.id, 'spark')}
            title="Spark"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50',
              drop.userVote === 'up' || drop.userVote === 'spark'
                ? 'border-primary-600 bg-primary-50 text-primary-800'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300'
            )}
          >
            {drop.userVote === 'up' || drop.userVote === 'spark' ? (
              <BoltSolid className="h-4 w-4 text-primary-700" />
            ) : (
              <BoltOutline className="h-4 w-4 text-gray-500" />
            )}
            <span>Spark</span>
            <span>{drop.upVotes || 0}</span>
          </button>

          {/* Pass (Thumbs Down) Button */}
          <button
            type="button"
            disabled={isVoting}
            onClick={() => onVote(drop.id, 'pass')}
            title="Pass"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50',
              drop.userVote === 'down' || drop.userVote === 'pass'
                ? 'border-gray-400 bg-gray-100 text-gray-800'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300'
            )}
          >
            <XMarkIcon className={cn("h-4 w-4", drop.userVote === 'down' || drop.userVote === 'pass' ? "text-gray-800" : "text-gray-500")} />
            <span>Pass</span>
            <span>{drop.downVotes || 0}</span>
          </button>

          {/* Owner Sparks Management Button */}
          {isOwner && sparks.length > 0 && (
            <button
              type="button"
              onClick={() => setIsSparksModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary-200 bg-primary-50 px-2.5 py-1.5 text-xs font-semibold text-primary-800 hover:bg-primary-100 transition-colors cursor-pointer ml-1"
            >
              <UserPlusIcon className="h-3.5 w-3.5 text-primary-700" />
              <span>Review Sparks ({sparks.length})</span>
              {pendingSparksCount > 0 && (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary-600 text-[10px] font-bold text-white">
                  {pendingSparksCount}
                </span>
              )}
            </button>
          )}
        </div>

        <span className="text-[11px] text-gray-400">
          {(drop.upVotes || 0) - (drop.downVotes || 0)} score
        </span>
      </div>

      {/* Sparks Review Modal for Drop Owner */}
      {isOwner && (
        <Modal
          open={isSparksModalOpen}
          onClose={() => setIsSparksModalOpen(false)}
          title="Students Who Sparked This Drop"
          size="md"
        >
          <div className="space-y-4">
            <p className="text-xs text-gray-500">
              When you agree with a student who sparked your drop, a shared SparkRoom will be created where you can chat in real time. Additional agreed students join the same SparkRoom.
            </p>

            <ul className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
              {sparks.map((spark) => {
                const sName = spark.user?.name || 'Anonymous Student';
                const sBranch = spark.user?.branch || '';
                const sCollege = spark.user?.collegeName || '';
                const sSubtitle = [sBranch, sCollege].filter(Boolean).join(' • ');

                return (
                  <li key={spark.userId} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 border border-primary-200 text-primary-800 font-bold text-xs">
                        {getInitials(sName)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{sName}</p>
                        {sSubtitle && <p className="text-xs text-gray-500 truncate">{sSubtitle}</p>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {spark.status === 'agreed' ? (
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                            In SparkRoom
                          </span>
                          {drop.groupId && onOpenSparkRoom && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsSparksModalOpen(false);
                                onOpenSparkRoom(drop.groupId!);
                              }}
                              className="rounded-lg bg-primary-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-primary-700 transition-colors cursor-pointer"
                            >
                              Chat
                            </button>
                          )}
                        </div>
                      ) : spark.status === 'dismissed' ? (
                        <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                          Dismissed
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleAgreeClick(spark.userId, sName)}
                            disabled={agreeMutation.isPending}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-1 text-xs font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <span>Agree &amp; Chat</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => dismissMutation.mutate(spark.userId)}
                            disabled={dismissMutation.isPending}
                            className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="flex justify-end pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsSparksModalOpen(false)}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Name SparkRoom Modal */}
      {isOwner && (
        <NameSparkRoomModal
          open={Boolean(sparkToName)}
          onClose={() => {
            setSparkToName(null);
            setIsSparksModalOpen(true);
          }}
          onConfirm={(roomName) => {
            if (sparkToName) {
              agreeMutation.mutate({ actorId: sparkToName.actorId, roomName });
            }
          }}
          isSubmitting={agreeMutation.isPending}
          actorName={sparkToName?.actorName}
          dropContent={drop.content}
        />
      )}
    </div>
  );
}
