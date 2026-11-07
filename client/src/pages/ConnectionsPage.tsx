import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useLocation } from 'react-router-dom';
import {
  MagnifyingGlassIcon,
  UserGroupIcon,
  AdjustmentsHorizontalIcon,
  ShareIcon,
  UserPlusIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { connectionsApi } from '../api/connections';
import { recommendationsApi } from '../api/recommendations';
import { searchApi, SearchFilters } from '../api/search';
import { useAuth } from '../context/AuthContext';
import { RecommendedUser } from '../types';
import { EmptyState } from '../components/shared/EmptyState';
import { UserCard } from '../components/shared/UserCard';
import { SkeletonCard } from '../components/shared/SkeletonCard';
import { SearchBar } from '../components/shared/SearchBar';
import { FilterPanel } from '../components/shared/FilterPanel';
import { InfiniteScrollLoader } from '../components/shared/InfiniteScrollLoader';
import { PageTabButton } from '../components/shared/PageTabButton';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { getErrorMessage } from '../lib/utils';

type PeerTab = 'recommendations' | 'connections' | 'secondDegree' | 'filter';

export default function ConnectionsPage() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const getInitialTab = (): PeerTab => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'recommendations' || tabParam === 'recommendation' || tabParam === 'similarity') return 'recommendations';
    if (tabParam === 'connections' || tabParam === 'connection') return 'connections';
    if (tabParam === 'secondDegree' || tabParam === 'second-degree') return 'secondDegree';
    if (tabParam === 'filter' || tabParam === 'search') return 'filter';

    const hash = (typeof window !== 'undefined' ? window.location.hash.toLowerCase() : '').replace('#', '');
    if (hash === 'recommendations' || hash === 'recommendation' || hash === 'similarity') return 'recommendations';
    if (hash === 'connections' || hash === 'connection') return 'connections';
    if (hash === 'seconddegree' || hash === 'second-degree') return 'secondDegree';
    if (hash === 'filter' || hash === 'search') return 'filter';

    if (location.pathname === '/connections') return 'connections';
    return 'connections';
  };

  const [activeTab, setActiveTab] = useState<PeerTab>(getInitialTab);
  const [searchQuery, setSearchQuery] = useState('');

  const handleTabChange = (tab: PeerTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const normalizePaginated = (resData: any) => {
    if (Array.isArray(resData)) return { data: resData, nextCursor: null };
    if (Array.isArray(resData?.data?.data)) return { ...resData, data: resData.data.data, nextCursor: resData.data.nextCursor ?? null };
    if (Array.isArray(resData?.data)) return { ...resData, data: resData.data, nextCursor: resData.nextCursor ?? null };
    return resData || { data: [], nextCursor: null };
  };

  // 1. Recommendations query (peer cosine similarity)
  const {
    data: recommendedUsers,
    isLoading: isLoadingRecommended,
    isError: isErrorRecommended,
    error: errorRecommended,
    refetch: refetchRecommended,
    hasNextPage: hasNextRecommended,
    isFetchingNextPage: isFetchingNextRecommended,
    fetchNextPage: fetchNextRecommended,
    sentinelRef: recommendedSentinelRef,
  } = useInfiniteScroll<RecommendedUser>({
    queryKey: ['recommendations', 'similarity'],
    enabled: activeTab === 'recommendations',
    queryFn: async (cursor) => {
      const res = await recommendationsApi.getSimilarity(cursor, 30);
      return normalizePaginated(res.data);
    },
  });

  // Filter peers directory state
  const [filterSearchQuery, setFilterSearchQuery] = useState('');
  const [filterAppliedQuery, setFilterAppliedQuery] = useState('');
  const [filterAppliedFilters, setFilterAppliedFilters] = useState<SearchFilters>({});
  const [hasFiltered, setHasFiltered] = useState(false);

  // 2. Fetch filtered users
  const {
    data: filteredUsers,
    isLoading: isLoadingFiltered,
    isFetching: isFetchingFiltered,
    isError: isFilteredError,
    error: filteredError,
    refetch: refetchFiltered,
    hasNextPage: hasNextFiltered,
    isFetchingNextPage: isFetchingNextFiltered,
    fetchNextPage: fetchNextFiltered,
    sentinelRef: filterSentinelRef,
  } = useInfiniteScroll<RecommendedUser>({
    queryKey: ['search', 'peers', filterAppliedFilters, filterAppliedQuery],
    enabled: activeTab === 'filter' && hasFiltered,
    queryFn: async (cursor) => {
      const res = await searchApi.searchUsers({ ...filterAppliedFilters, q: filterAppliedQuery }, cursor, 30);
      return normalizePaginated(res.data);
    },
  });

  const isFilterLoading = hasFiltered && (isLoadingFiltered || (isFetchingFiltered && !isFetchingNextFiltered));

  // 3. Fetch accepted connections
  const {
    data: connectionsData,
    isLoading: isLoadingConnections,
    isError: isConnectionsError,
    error: connectionsError,
  } = useQuery({
    queryKey: ['connections'],
    queryFn: async () => {
      const res = await connectionsApi.list(null, 100);
      const body = res.data as any;
      return body.data || body || [];
    },
  });

  // 4. Fetch 2nd-degree recommendations
  const {
    data: secondDegreeUsers,
    isLoading: isLoadingSecondDegree,
    isError: isSecondDegreeError,
    error: secondDegreeError,
    refetch: refetchSecondDegree,
    hasNextPage: hasNextPageSecondDegree,
    isFetchingNextPage: isFetchingNextPageSecondDegree,
    fetchNextPage: fetchNextPageSecondDegree,
    sentinelRef: secondDegreeSentinelRef,
  } = useInfiniteScroll<RecommendedUser>({
    queryKey: ['connections', 'second-degree'],
    enabled: activeTab === 'secondDegree',
    queryFn: async (cursor) => {
      const res = await recommendationsApi.getSecondDegree(cursor, 30);
      return normalizePaginated(res.data);
    },
  });

  // Remove connection mutation
  const removeMutation = useMutation({
    mutationFn: (id: string) => connectionsApi.remove(id),
    onSuccess: () => {
      toast.success('Connection removed');
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      queryClient.invalidateQueries({ queryKey: ['connections', 'second-degree'] });
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove connection'));
    },
  });

  const connections: any[] = connectionsData || [];

  // Filter connections by search query
  const filteredConnections = useMemo(() => {
    if (!searchQuery.trim()) return connections;
    const q = searchQuery.toLowerCase();
    return connections.filter((c) => {
      const name = (c.name || '').toLowerCase();
      const college = (c.collegeName || c.college_name || '').toLowerCase();
      const branch = (c.branch || '').toLowerCase();
      const skills = (c.skills || []).map((s: any) => (typeof s === 'string' ? s : s.name).toLowerCase()).join(' ');
      return name.includes(q) || college.includes(q) || branch.includes(q) || skills.includes(q);
    });
  }, [connections, searchQuery]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">#peers</h1>
          <p className="mt-1 text-sm text-gray-500">
            Collaborators, direct connections, and verified student directory across institutions.
          </p>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <PageTabButton
          active={activeTab === 'connections'}
          onClick={() => handleTabChange('connections')}
          icon={UserGroupIcon}
          title="#connections"
          subtitle="Verified student peers"
          count={connections.length}
        />
        <PageTabButton
          active={activeTab === 'secondDegree'}
          onClick={() => handleTabChange('secondDegree')}
          icon={ShareIcon}
          title="#secondDegree"
          subtitle="2nd-degree network"
        />
        <PageTabButton
          active={activeTab === 'recommendations'}
          onClick={() => handleTabChange('recommendations')}
          icon={UserPlusIcon}
          title="#recommendation"
          subtitle="Skill-matched peers"
          count={recommendedUsers.length > 0 ? recommendedUsers.length : null}
        />
        <PageTabButton
          active={activeTab === 'filter'}
          onClick={() => handleTabChange('filter')}
          icon={AdjustmentsHorizontalIcon}
          title="#filter"
          subtitle="Search & filter directory"
        />
      </div>

      {/* TAB 1: PEER RECOMMENDATIONS (SIMILARITY) */}
      {activeTab === 'recommendations' && (
        <div>
          <p className="text-xs text-gray-500 mb-6">
            Ranked by cosine vector similarity between your verified skills and academic peer profiles.
          </p>

          {isLoadingRecommended ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : isErrorRecommended ? (
            <EmptyState
              title="Something went wrong"
              description={getErrorMessage(errorRecommended, "We couldn't load students at this time. Please check your connection and try again.")}
              action={{
                label: 'Try Again',
                onClick: () => refetchRecommended(),
              }}
            />
          ) : recommendedUsers.length === 0 ? (
            <EmptyState
              title="No students found"
              description="Check back later for more personalized recommendations or update your skills in your profile."
            />
          ) : (
            <div className="flex flex-col gap-6 pb-12">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {recommendedUsers.map((u) => (
                  <UserCard
                    key={u.id}
                    user={u}
                    mode="similarity"
                    onConnect={() => {
                      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
                    }}
                  />
                ))}
              </div>

              {recommendedUsers.length > 0 && (
                <InfiniteScrollLoader
                  ref={recommendedSentinelRef}
                  isFetchingNextPage={isFetchingNextRecommended}
                  hasNextPage={hasNextRecommended}
                  onLoadMore={() => fetchNextRecommended()}
                  label="Load More Students"
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACCEPTED CONNECTIONS */}
      {activeTab === 'connections' && (
        <div>
          {/* Search filter */}
          {connections.length > 0 && (
            <div className="mb-6 relative max-w-md">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <MagnifyingGlassIcon className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, college, or skill..."
                className="block w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-4 text-sm text-gray-900 placeholder-gray-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 shadow-xs"
              />
            </div>
          )}

          {isLoadingConnections ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : filteredConnections.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredConnections.map((user) => (
                <UserCard
                  key={user.id || user.friendId}
                  user={user}
                  mode="connection"
                  onDisconnect={(connId) => removeMutation.mutate(connId)}
                  isDisconnecting={removeMutation.isPending}
                />
              ))}
            </div>
          ) : isConnectionsError ? (
            <EmptyState
              title="Failed to load connections"
              description={getErrorMessage(connectionsError, "Could not retrieve your connection list. Please try again.")}
              action={{
                label: 'Retry',
                onClick: () => queryClient.invalidateQueries({ queryKey: ['connections'] }),
              }}
            />
          ) : connections.length > 0 ? (
            <EmptyState
              title="No connections matched your search"
              description={`No connected students found matching "${searchQuery}".`}
              action={{
                label: 'Clear Search',
                onClick: () => setSearchQuery(''),
              }}
            />
          ) : (
            <EmptyState
              title="No connections yet"
              description="Expand your student circle by discovering peers through recommendations or browsing the collaborative project boards."
              action={{
                label: 'View Recommendations',
                onClick: () => handleTabChange('recommendations'),
              }}
            />
          )}
        </div>
      )}

      {/* TAB 3: 2ND-DEGREE NETWORK */}
      {activeTab === 'secondDegree' && (
        <div>
          {isLoadingSecondDegree ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : isSecondDegreeError ? (
            <EmptyState
              title="Failed to load suggestions"
              description={getErrorMessage(secondDegreeError, "Could not retrieve 2nd-degree network suggestions. Please try again.")}
              action={{
                label: 'Retry',
                onClick: () => refetchSecondDegree(),
              }}
            />
          ) : secondDegreeUsers.length > 0 ? (
            <div>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {secondDegreeUsers.map((user) => (
                  <UserCard
                    key={user.id}
                    user={user}
                    mode="second_degree"
                    onConnect={() => {
                      queryClient.invalidateQueries({ queryKey: ['connections', 'second-degree'] });
                      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
                    }}
                  />
                ))}
              </div>
              <InfiniteScrollLoader
                ref={secondDegreeSentinelRef}
                isFetchingNextPage={isFetchingNextPageSecondDegree}
                hasNextPage={hasNextPageSecondDegree}
                onLoadMore={() => fetchNextPageSecondDegree()}
                label="Load More Suggestions"
              />
            </div>
          ) : (
            <EmptyState
              title="No 2nd-degree connections yet"
              description="Connect with more classmates to expand your network and discover friends of friends."
              action={{
                label: 'View Recommendations',
                onClick: () => handleTabChange('recommendations'),
              }}
            />
          )}
        </div>
      )}

      {/* TAB 4: FILTER PEERS DIRECTORY */}
      {activeTab === 'filter' && (
        <div>
          <div className="mb-6 flex flex-col space-y-3">
            <SearchBar 
              value={filterSearchQuery}
              onChange={setFilterSearchQuery} 
              onSearch={() => {
                setFilterAppliedQuery(filterSearchQuery);
                setHasFiltered(true);
              }} 
              placeholder="Search students by name, bio, or college..." 
            />
            <FilterPanel 
              filters={filterAppliedFilters} 
              onApply={(newFilters) => {
                setFilterAppliedFilters(newFilters);
                setFilterAppliedQuery(filterSearchQuery);
                setHasFiltered(true);
              }} 
              onClear={() => {
                setFilterAppliedFilters({});
                setFilterAppliedQuery('');
                setFilterSearchQuery('');
                setHasFiltered(false);
              }} 
              isSearching={isFilterLoading}
            />
          </div>

          {!hasFiltered ? (
            <EmptyState 
              title="Filter student peers" 
              description="Select your desired filter options above (college, year, skills, or intent) and click 'Search' to discover students."
            />
          ) : isFilterLoading && filteredUsers.length === 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : isFilteredError ? (
            <EmptyState 
              title="Something went wrong" 
              description={getErrorMessage(filteredError, "We couldn't load students at this time. Please check your connection and try again.")}
              action={{
                label: 'Try Again',
                onClick: () => refetchFiltered(),
              }}
            />
          ) : filteredUsers.length === 0 ? (
            <EmptyState 
              title="No students found" 
              description="No students matched your search criteria. Try broadening your filters or choosing different skills."
            />
          ) : (
            <div className="flex flex-col gap-6 pb-12">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredUsers.map((u) => (
                  <UserCard
                    key={u.id}
                    user={u}
                    mode="search"
                    onConnect={() => {
                      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
                    }}
                  />
                ))}
              </div>

              {filteredUsers.length > 0 && (
                <InfiniteScrollLoader 
                  ref={filterSentinelRef} 
                  isFetchingNextPage={isFetchingNextFiltered} 
                  hasNextPage={hasNextFiltered}
                  onLoadMore={() => fetchNextFiltered()}
                  label="Load More Students"
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
