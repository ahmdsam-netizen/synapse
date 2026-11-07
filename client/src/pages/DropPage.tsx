import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline';
import { Drop } from '../types';
import { DropCard } from '../components/drops/DropCard';
import { EmptyState } from '../components/shared/EmptyState';
import { InfiniteScrollLoader } from '../components/shared/InfiniteScrollLoader';
import { GroupDetail } from '../components/groups/GroupDetail';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { dropsApi } from '../api/drops';
import { normalizePaginated } from '../lib/utils';

export default function DropPage() {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // All drops feed
  const {
    data: drops,
    hasNextPage: hasNextDrops,
    isFetchingNextPage: isFetchingNextDrops,
    isLoading: isLoadingDrops,
    fetchNextPage: fetchNextDrops,
    sentinelRef: dropsSentinelRef,
  } = useInfiniteScroll<Drop>({
    queryKey: ['drops', 'all'],
    queryFn: async (cursor) => {
      const res = await dropsApi.getDrops(cursor, 20);
      return normalizePaginated(res.data);
    },
  });

  // Vote drop mutation
  const voteMutation = useMutation({
    mutationFn: ({ id, voteType }: { id: string; voteType: 'up' | 'down' | 'spark' | 'pass' }) =>
      dropsApi.voteDrop(id, voteType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drops'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to register vote');
    },
  });

  // Delete drop mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => dropsApi.deleteDrop(id),
    onSuccess: () => {
      toast.success('Drop deleted');
      queryClient.invalidateQueries({ queryKey: ['drops'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to delete drop');
    },
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <ChatBubbleLeftRightIcon className="h-6 w-6 text-gray-400" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">#drop</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Live student updates, project milestones, and engineering announcements from across the network.
          </p>
        </div>
      </div>

      <div className="max-w-3xl space-y-4">
        {isLoadingDrops ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-xl bg-gray-100" />
            ))}
          </div>
        ) : drops.length === 0 ? (
          <EmptyState
            title="No drops yet"
            description="Be the first to drop an update, thought, or announcement for the student community. Visit your profile to post a drop."
          />
        ) : (
          <div className="space-y-4 pb-12">
            {drops.map((drop) => (
              <DropCard
                key={drop.id}
                drop={drop}
                onVote={(id, voteType) => voteMutation.mutate({ id, voteType })}
                onDelete={(id) => deleteMutation.mutate(id)}
                onOpenSparkRoom={(groupId) => setSelectedGroupId(groupId)}
                isVoting={voteMutation.isPending}
              />
            ))}

            <InfiniteScrollLoader
              ref={dropsSentinelRef}
              hasNextPage={hasNextDrops}
              isFetchingNextPage={isFetchingNextDrops}
              onLoadMore={() => fetchNextDrops()}
              label="Load More Drops"
            />
          </div>
        )}
      </div>

      {selectedGroupId && (
        <GroupDetail
          groupId={selectedGroupId}
          onClose={() => setSelectedGroupId(null)}
        />
      )}
    </div>
  );
}

export { DropPage as ExplorePage };
