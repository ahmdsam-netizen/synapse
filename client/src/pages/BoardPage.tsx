import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  GlobeAltIcon,
  ClipboardDocumentListIcon,
  FolderIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  PlusIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { boardsApi } from '../api/boards';
import { groupsApi } from '../api/groups';
import { communitiesApi } from '../api/communities';
import { PostingCard } from '../components/shared/PostingCard';
import { PostingDetailView } from '../components/board/PostingDetailView';
import { EmptyState } from '../components/shared/EmptyState';
import { InfiniteScrollLoader } from '../components/shared/InfiniteScrollLoader';
import { JoinRequestModal } from '../components/board/JoinRequestModal';
import { CreatePostingOnlyModal } from '../components/board/CreatePostingOnlyModal';
import { CreateCommunityModal } from '../components/communities/CreateCommunityModal';
import { CommunityCard } from '../components/communities/CommunityCard';
import { CommunityDetail } from '../components/communities/CommunityDetail';
import { PageTabButton } from '../components/shared/PageTabButton';
import { BoardPosting, Community } from '../types';
import { cn } from '../lib/utils';

export default function BoardPage() {
  const [selectedTabIndex, setSelectedTabIndex] = useState(0);
  const [selectedPosting, setSelectedPosting] = useState<BoardPosting | null>(null);
  const [viewingPosting, setViewingPosting] = useState<BoardPosting | null>(null);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isCreatePostingOpen, setIsCreatePostingOpen] = useState(false);
  const [isCreateCommunityOpen, setIsCreateCommunityOpen] = useState(false);
  const [postingInitialGroupId, setPostingInitialGroupId] = useState<string | undefined>(undefined);
  const [viewingCommunityId, setViewingCommunityId] = useState<string | null>(null);

  // Search/filter state: lives inside the merged #all tab
  const [searchPostInput, setSearchPostInput] = useState('');
  const [appliedPostQuery, setAppliedPostQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'project' | 'hackathon' | 'competition'>('all');
  const [hasSearchedPost, setHasSearchedPost] = useState(false);

  const queryClient = useQueryClient();

  const normalizePaginated = (resData: any) => {
    if (Array.isArray(resData)) return { data: resData, nextCursor: null };
    if (Array.isArray(resData?.data?.data)) return { data: resData.data.data, nextCursor: resData.data.nextCursor ?? null };
    if (Array.isArray(resData?.data)) return { data: resData.data, nextCursor: resData.nextCursor ?? null };
    return resData || { data: [], nextCursor: null };
  };

  // 1. Global Postings
  const {
    data: globalPostings,
    hasNextPage: hasNextGlobal,
    isFetchingNextPage: isFetchingNextGlobal,
    isLoading: isLoadingGlobal,
    fetchNextPage: fetchNextGlobal,
    sentinelRef: globalRef,
  } = useInfiniteScroll<BoardPosting>({
    queryKey: ['board', 'global'],
    queryFn: async (cursor) => {
      const res = await boardsApi.getGlobal({ cursor, limit: 30 });
      return normalizePaginated(res.data);
    },
  });

  // 2. Matched / Recommended Postings
  const {
    data: matchedPostings,
    hasNextPage: hasNextMatched,
    isFetchingNextPage: isFetchingNextMatched,
    isLoading: isLoadingMatched,
    fetchNextPage: fetchNextMatched,
    sentinelRef: matchedRef,
  } = useInfiniteScroll<BoardPosting>({
    queryKey: ['board', 'matched'],
    enabled: selectedTabIndex === 1,
    queryFn: async (cursor) => {
      const res = await boardsApi.getMatched(cursor, 30);
      return normalizePaginated(res.data);
    },
  });

  // 3. User's Own Postings
  const {
    data: myPostings,
    hasNextPage: hasNextMyPostings,
    isFetchingNextPage: isFetchingNextMyPostings,
    isLoading: isLoadingMyPostings,
    fetchNextPage: fetchNextMyPostings,
    sentinelRef: myPostingsRef,
  } = useInfiniteScroll<BoardPosting>({
    queryKey: ['board', 'my-postings'],
    queryFn: async (cursor) => {
      const res = await boardsApi.getMyPostings({ cursor, limit: 30 });
      return normalizePaginated(res.data);
    },
  });

  // 4. Search Postings: enabled only inside the #all tab when a search/filter is active
  const {
    data: searchPostings,
    hasNextPage: hasNextSearch,
    isFetchingNextPage: isFetchingNextSearch,
    isLoading: isLoadingSearch,
    fetchNextPage: fetchNextSearch,
    sentinelRef: searchRef,
  } = useInfiniteScroll<BoardPosting>({
    queryKey: ['board', 'search', appliedPostQuery, selectedCategory],
    enabled: selectedTabIndex === 0 && hasSearchedPost,
    queryFn: async (cursor) => {
      const res = await boardsApi.getGlobal({
        cursor,
        limit: 30,
        q: appliedPostQuery || undefined,
        community: selectedCategory !== 'all' ? selectedCategory : undefined,
      });
      return normalizePaginated(res.data);
    },
  });

  const handleSearchPost = () => {
    setAppliedPostQuery(searchPostInput.trim());
    setHasSearchedPost(true);
  };

  const handleCategoryChange = (cat: 'all' | 'project' | 'hackathon' | 'competition') => {
    setSelectedCategory(cat);
    setAppliedPostQuery(searchPostInput.trim());
    setHasSearchedPost(true);
  };

  const clearSearch = () => {
    setSearchPostInput('');
    setAppliedPostQuery('');
    setSelectedCategory('all');
    setHasSearchedPost(false);
  };

  const { data: myGroupsData } = useQuery({
    queryKey: ['groups', 'me'],
    queryFn: () => groupsApi.getMyGroups(),
  });
  const myGroups: any[] = (myGroupsData?.data as any)?.data || myGroupsData?.data || [];
  const isAdminOfAnyGroup = myGroups.some((g: any) => g.userRole === 'admin' || g.role === 'admin');

  const { data: myCommunitiesData } = useQuery({
    queryKey: ['communities', 'me'],
    queryFn: () => communitiesApi.getMyCommunities(),
  });
  const myCommunities: Community[] = (myCommunitiesData?.data as any)?.data || myCommunitiesData?.data || [];

  const deletePostingMutation = useMutation({
    mutationFn: (postingId: string) => boardsApi.deletePosting(postingId),
    onSuccess: () => {
      toast.success('Posting deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['board'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to delete posting');
    },
  });

  const handleDeletePosting = (postingId: string) => {
    if (window.confirm('Are you sure you want to delete this posting? All pending join requests for this posting will also be removed.')) {
      deletePostingMutation.mutate(postingId);
    }
  };

  const handleRequestClick = (posting: BoardPosting) => {
    setSelectedPosting(posting);
    setIsJoinModalOpen(true);
  };

  const renderPostings = (
    postings: BoardPosting[],
    ref: any,
    hasNextPage: boolean,
    isFetchingNextPage: boolean,
    tabType: 'global' | 'matched' | 'my-postings',
    onLoadMore?: () => void
  ) => {
    if (postings.length === 0) {
      if (tabType === 'matched') {
        return (
          <EmptyState
            title="No matched postings found"
            description="Update your profile skills and interests to get matched with relevant communities and opportunities."
          />
        );
      }
      return (
        <EmptyState
          title="No postings available"
          description="There are currently no active recruitment postings in this view. Check back soon or create a new posting."
        />
      );
    }

    return (
      <div className="flex flex-col gap-6 pb-12">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {postings.map((posting: BoardPosting) => (
            <PostingCard
              key={posting.id}
              posting={posting}
              onClick={() => setViewingPosting(posting)}
              isMatchedTab={tabType === 'matched'}
              isMyPost={tabType === 'my-postings'}
            />
          ))}
        </div>
        <InfiniteScrollLoader
          ref={ref}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={onLoadMore}
          label="Load More Postings"
        />
      </div>
    );
  };

  if (viewingPosting) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PostingDetailView
          posting={viewingPosting}
          onBack={() => setViewingPosting(null)}
          onRequestClick={() => handleRequestClick(viewingPosting)}
          onDeleteClick={() => {
            handleDeletePosting(viewingPosting.id);
            setViewingPosting(null);
          }}
        />

        {selectedPosting && (
          <JoinRequestModal
            open={isJoinModalOpen}
            onClose={() => {
              setIsJoinModalOpen(false);
              setTimeout(() => setSelectedPosting(null), 300);
            }}
            onSuccess={() => {
              setViewingPosting((prev) => (prev ? { ...prev, hasRequested: true } : null));
            }}
            posting={selectedPosting}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">#board & communities</h1>
          <p className="mt-1 text-sm text-gray-500">
            Browse recruitment postings and manage the student communities you are part of.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsCreatePostingOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors cursor-pointer"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Create Post</span>
        </button>
      </div>

      {/* Tabs: 4 tabs: #all (browse + inline search/filter merged), #recommended, #byMe, #myCommunities */}
      <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <PageTabButton
          active={selectedTabIndex === 0}
          onClick={() => setSelectedTabIndex(0)}
          icon={GlobeAltIcon}
          title="#all"
          subtitle="Browse & search postings"
        />
        <PageTabButton
          active={selectedTabIndex === 1}
          onClick={() => setSelectedTabIndex(1)}
          icon={ClipboardDocumentListIcon}
          title="#recommended"
          subtitle="Matched for your skills"
        />
        <PageTabButton
          active={selectedTabIndex === 2}
          onClick={() => setSelectedTabIndex(2)}
          icon={FolderIcon}
          title="#byMe"
          subtitle="Your community postings"
          count={myPostings.length}
        />
        <PageTabButton
          active={selectedTabIndex === 3}
          onClick={() => setSelectedTabIndex(3)}
          icon={UsersIcon}
          title="#myCommunities"
          subtitle="Communities you joined"
          count={myCommunities.length > 0 ? myCommunities.length : null}
        />
      </div>

      {/* VIEW 0: ALL POSTINGS + INLINE SEARCH & FILTER (merged) */}
      {selectedTabIndex === 0 && (
        <div className="space-y-5">
          {/* Search bar */}
          <div className="flex flex-col gap-3">
            <div className="flex gap-2 max-w-xl">
              <div className="relative flex-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <MagnifyingGlassIcon className="h-4 w-4 text-gray-400" />
                </div>
                <input
                  type="text"
                  value={searchPostInput}
                  onChange={(e) => setSearchPostInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearchPost();
                  }}
                  placeholder="Search by role, skill, or project title..."
                  className="block w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-10 text-sm text-gray-900 placeholder-gray-400 focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600 shadow-xs"
                />
                {searchPostInput && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleSearchPost}
                className="rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors cursor-pointer shrink-0"
              >
                Search
              </button>
            </div>

            {/* Category filter chips */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-gray-500">Category:</span>
              {(['all', 'project', 'hackathon', 'competition'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={cn(
                    'rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-all cursor-pointer border',
                    selectedCategory === cat
                      ? 'bg-primary-600 text-white border-primary-600 shadow-xs'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                  )}
                >
                  {cat === 'all' ? 'All Categories' : cat}
                </button>
              ))}
            </div>
          </div>

          {/* Feed: search results when active, otherwise full global feed */}
          {hasSearchedPost ? (
            isLoadingSearch && searchPostings.length === 0 ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-64 animate-pulse rounded-xl bg-gray-200" />
                ))}
              </div>
            ) : searchPostings.length === 0 ? (
              <EmptyState
                title="No postings found"
                description={`No project postings matched "${appliedPostQuery || selectedCategory}". Try broader keywords or clearing your filter.`}
                action={{ label: 'Clear Search', onClick: clearSearch }}
              />
            ) : (
              renderPostings(
                searchPostings,
                searchRef,
                hasNextSearch,
                isFetchingNextSearch,
                'global',
                () => fetchNextSearch()
              )
            )
          ) : isLoadingGlobal ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-64 animate-pulse rounded-xl bg-gray-200" />
              ))}
            </div>
          ) : (
            renderPostings(
              globalPostings,
              globalRef,
              hasNextGlobal,
              isFetchingNextGlobal,
              'global',
              () => fetchNextGlobal()
            )
          )}
        </div>
      )}

      {/* VIEW 1: RECOMMENDED POSTINGS */}
      {selectedTabIndex === 1 && (
        <>
          {isLoadingMatched ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-64 animate-pulse rounded-xl bg-gray-200" />
              ))}
            </div>
          ) : (
            renderPostings(
              matchedPostings,
              matchedRef,
              hasNextMatched,
              isFetchingNextMatched,
              'matched',
              () => fetchNextMatched()
            )
          )}
        </>
      )}

      {/* VIEW 2: BY ME */}
      {selectedTabIndex === 2 && (
        <>
          {isLoadingMyPostings ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-64 animate-pulse rounded-xl bg-gray-200" />
              ))}
            </div>
          ) : myPostings.length === 0 ? (
            <EmptyState
              title="No postings created"
              description="You have not created any postings yet."
              action={
                isAdminOfAnyGroup
                  ? {
                      label: 'Create Posting',
                      onClick: () => setIsCreatePostingOpen(true),
                    }
                  : undefined
              }
            />
          ) : (
            renderPostings(
              myPostings,
              myPostingsRef,
              hasNextMyPostings,
              isFetchingNextMyPostings,
              'my-postings',
              () => fetchNextMyPostings()
            )
          )}
        </>
      )}

      {/* VIEW 3: MY COMMUNITIES */}
      {selectedTabIndex === 3 && (
        <>
          {myCommunities.length === 0 ? (
            <EmptyState
              title="No communities joined"
              description="You are not a member of any community yet. Browse communities or ask an admin to invite you."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {myCommunities.map((community: Community) => (
                <CommunityCard
                  key={community.id}
                  community={community}
                  onClick={() => setViewingCommunityId(community.id)}
                />
              ))}
            </div>
          )}

          {viewingCommunityId && (
            <CommunityDetail
              communityId={viewingCommunityId}
              onClose={() => setViewingCommunityId(null)}
            />
          )}
        </>
      )}

      {selectedPosting && (
        <JoinRequestModal
          open={isJoinModalOpen}
          onClose={() => {
            setIsJoinModalOpen(false);
            setTimeout(() => setSelectedPosting(null), 300);
          }}
          posting={selectedPosting}
        />
      )}

      <CreatePostingOnlyModal
        open={isCreatePostingOpen}
        onClose={() => {
          setIsCreatePostingOpen(false);
          setPostingInitialGroupId(undefined);
        }}
        initialGroupId={postingInitialGroupId}
        onRequestCreateCommunity={() => {
          setIsCreatePostingOpen(false);
          setIsCreateCommunityOpen(true);
        }}
      />

      <CreateCommunityModal
        open={isCreateCommunityOpen}
        onClose={() => setIsCreateCommunityOpen(false)}
        onSuccess={(newCommunityId) => {
          setIsCreateCommunityOpen(false);
          setPostingInitialGroupId(newCommunityId);
          setIsCreatePostingOpen(true);
        }}
      />
    </div>
  );
}
