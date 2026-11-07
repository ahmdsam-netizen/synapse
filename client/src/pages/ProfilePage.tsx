import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { usersApi } from '../api/users';
import { dropsApi } from '../api/drops';
import ProfileHeader from '../components/profile/ProfileHeader';
import SkillEditor from '../components/profile/SkillEditor';
import InterestEditor from '../components/profile/InterestEditor';
import WorkItemCard from '../components/profile/WorkItemCard';
import WorkItemForm from '../components/profile/WorkItemForm';
import { DropCard } from '../components/drops/DropCard';
import { CreateDropBox } from '../components/drops/CreateDropBox';
import { PageTabButton } from '../components/shared/PageTabButton';
import { InfiniteScrollLoader } from '../components/shared/InfiniteScrollLoader';
import { GroupDetail } from '../components/groups/GroupDetail';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import {
  AcademicCapIcon,
  FolderIcon,
  ChatBubbleLeftRightIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import { UserProfile, Drop } from '../types';

type ProfileTab = 'skill_interest' | 'work_project' | 'drops';

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<ProfileTab>('skill_interest');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isWorkItemFormOpen, setIsWorkItemFormOpen] = useState(false);
  const [editingWorkItem, setEditingWorkItem] = useState<any>(null);

  // Sync tab with URL hash if present
  useEffect(() => {
    const hash = window.location.hash.toLowerCase();
    if (hash === '#drops') {
      setActiveTab('drops');
    } else if (hash === '#work&project' || hash === '#work' || hash === '#project') {
      setActiveTab('work_project');
    } else if (hash === '#skill&interest' || hash === '#skills' || hash === '#interests') {
      setActiveTab('skill_interest');
    }
  }, []);

  const isOwnProfile = !id || id === 'me' || id === user?.id;
  const profileId = isOwnProfile ? 'me' : id;

  const { data: responseData, isPending, error } = useQuery({
    queryKey: ['profile', profileId],
    queryFn: async () => {
      const res = isOwnProfile ? await usersApi.getMe() : await usersApi.getProfile(profileId as string);
      return res.data;
    },
  });

  const profile: UserProfile | undefined = (responseData as any)?.user || (responseData as any)?.data || responseData;
  const targetUserId = profile?.id || (isOwnProfile ? user?.id : undefined);

  // Helper for paginated response
  const normalizePaginated = (resData: any) => {
    if (Array.isArray(resData)) return { data: resData, nextCursor: null };
    if (Array.isArray(resData?.data?.data)) return { data: resData.data.data, nextCursor: resData.data.nextCursor ?? null };
    if (Array.isArray(resData?.data)) return { data: resData.data, nextCursor: resData.nextCursor ?? null };
    return resData || { data: [], nextCursor: null };
  };

  // Drops query for this profile
  const {
    data: profileDrops,
    hasNextPage: hasNextDrops,
    isFetchingNextPage: isFetchingNextDrops,
    isLoading: isLoadingDrops,
    fetchNextPage: fetchNextDrops,
    sentinelRef: dropsSentinelRef,
  } = useInfiniteScroll<Drop>({
    queryKey: ['drops', targetUserId],
    enabled: activeTab === 'drops' && !!targetUserId,
    queryFn: async (cursor) => {
      const res = await dropsApi.getDrops(cursor, 20, targetUserId);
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
    mutationFn: (dropId: string) => dropsApi.deleteDrop(dropId),
    onSuccess: () => {
      toast.success('Drop deleted');
      queryClient.invalidateQueries({ queryKey: ['drops'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to delete drop');
    },
  });

  if (isPending) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <h2 className="text-2xl font-bold text-gray-800">Profile not found</h2>
        <p className="text-gray-600 mt-2">The user you are looking for does not exist or has been removed.</p>
      </div>
    );
  }

  const workItems = profile.workItems || (profile as any).work_items || [];
  const skillsCount = (profile.skills || []).length;
  const interestsCount = (profile.interests || []).length;
  const totalSkillsAndInterests = skillsCount + interestsCount;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Top Profile Header Card */}
      <ProfileHeader profile={profile} isOwnProfile={isOwnProfile} />

      {/* Profile Section Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <PageTabButton
          active={activeTab === 'skill_interest'}
          onClick={() => {
            setActiveTab('skill_interest');
            window.location.hash = '#skill&interest';
          }}
          icon={AcademicCapIcon}
          title="#skill&interest"
          subtitle="Skills and interest domains"
          count={totalSkillsAndInterests}
        />
        <PageTabButton
          active={activeTab === 'work_project'}
          onClick={() => {
            setActiveTab('work_project');
            window.location.hash = '#work&project';
          }}
          icon={FolderIcon}
          title="#work&project"
          subtitle="Engineering builds and portfolio"
          count={workItems.length}
        />
        <PageTabButton
          active={activeTab === 'drops'}
          onClick={() => {
            setActiveTab('drops');
            window.location.hash = '#drops';
          }}
          icon={ChatBubbleLeftRightIcon}
          title="#drops"
          subtitle={isOwnProfile ? 'My drops and updates' : 'Student drops and updates'}
          count={profileDrops.length > 0 ? profileDrops.length : null}
        />
      </div>

      {/* SECTION 1: #skill&interest */}
      {activeTab === 'skill_interest' && (
        <div className="space-y-6">
          <SkillEditor skills={profile.skills || []} isOwnProfile={isOwnProfile} />
          <InterestEditor interests={profile.interests || []} isOwnProfile={isOwnProfile} />
        </div>
      )}

      {/* SECTION 2: #work&project */}
      {activeTab === 'work_project' && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold text-gray-900">#work&project</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Engineering capstones, repositories, and technical portfolio projects
              </p>
            </div>
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => {
                  setEditingWorkItem(null);
                  setIsWorkItemFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg px-4 py-2 transition-colors text-sm font-semibold cursor-pointer shadow-xs self-start sm:self-auto"
              >
                <PlusIcon className="h-4 w-4" />
                <span>Add Project</span>
              </button>
            )}
          </div>

          {workItems.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-200 p-8 text-center">
              <FolderIcon className="mx-auto h-10 w-10 text-gray-300 mb-2" />
              <h4 className="text-sm font-semibold text-gray-900">No work items or projects added yet</h4>
              <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                {isOwnProfile
                  ? 'Showcase your engineering builds, open-source repositories, and capstone projects to prospective teammates.'
                  : 'This student has not added any projects to their portfolio yet.'}
              </p>
              {isOwnProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingWorkItem(null);
                    setIsWorkItemFormOpen(true);
                  }}
                  className="mt-4 inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors cursor-pointer"
                >
                  <PlusIcon className="h-4 w-4" />
                  <span>Add Your First Project</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {workItems.map((item: any) => (
                <WorkItemCard
                  key={item.id}
                  item={item}
                  isOwnProfile={isOwnProfile}
                  onEdit={() => {
                    setEditingWorkItem(item);
                    setIsWorkItemFormOpen(true);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: #drops */}
      {activeTab === 'drops' && (
        <div className="space-y-6">
          {isOwnProfile && <CreateDropBox />}

          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-gray-900">#drops</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {isOwnProfile
                    ? 'Your published updates, engineering thoughts, and community announcements'
                    : `Updates and thoughts published by ${profile.name || 'this student'}`}
                </p>
              </div>
              {profileDrops.length > 0 && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-primary-50 text-primary-800 border border-primary-200">
                  {profileDrops.length} {profileDrops.length === 1 ? 'drop' : 'drops'}
                </span>
              )}
            </div>

            {isLoadingDrops ? (
              <div className="space-y-4 pt-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-32 animate-pulse rounded-xl bg-gray-100" />
                ))}
              </div>
            ) : profileDrops.length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-200 p-8 text-center">
                <ChatBubbleLeftRightIcon className="mx-auto h-10 w-10 text-gray-300 mb-2" />
                <h4 className="text-sm font-semibold text-gray-900">
                  {isOwnProfile ? 'No drops published yet' : 'No drops yet'}
                </h4>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                  {isOwnProfile
                    ? 'Publish your first drop above to share updates, capstone milestones, or questions with the campus network.'
                    : 'This student has not shared any drops yet.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4 pt-2 pb-2">
                {profileDrops.map((drop) => (
                  <DropCard
                    key={drop.id}
                    drop={drop}
                    onVote={(dropId, voteType) => voteMutation.mutate({ id: dropId, voteType })}
                    onDelete={(dropId) => deleteMutation.mutate(dropId)}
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
        </div>
      )}

      {/* Modal for adding/editing work item */}
      {isWorkItemFormOpen && (
        <WorkItemForm
          isOpen={isWorkItemFormOpen}
          onClose={() => {
            setIsWorkItemFormOpen(false);
            setEditingWorkItem(null);
          }}
          initialData={editingWorkItem}
        />
      )}

      {/* SparkRoom Chat Drawer/Modal */}
      {selectedGroupId && (
        <GroupDetail
          groupId={selectedGroupId}
          onClose={() => setSelectedGroupId(null)}
        />
      )}
    </div>
  );
}
