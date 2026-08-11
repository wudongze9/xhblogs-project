export type ContentKind = 'post' | 'chatter' | 'moment' | 'about';
export type ContentStatus = 'draft' | 'published';

export type ContentEntry = {
  id: string;
  kind: ContentKind;
  slug: string;
  title: string;
  description: string;
  content: string;
  cover: string;
  tags: string[];
  mood: string;
  location: string;
  images: string[];
  status: ContentStatus;
  publishedAt: string | null;
  date: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type AlbumRecord = { id: string; title: string; description: string; cover: string; date: string; photos: Array<{ id: string; url: string; caption: string; sortOrder: number }>; sortOrder: number; deletedAt: string | null };
export type FriendRecord = { id: string; name: string; url: string; description: string; avatar: string; themeColor: string; sortOrder: number; deletedAt: string | null };
export type ProjectRecord = { id: string; name: string; description: string; icon: string; githubUrl: string; tags: string[]; sortOrder: number; deletedAt: string | null };
export type MediaAsset = { id: string; originalName: string; mimeType: string; size: number; url: string; folderId: string | null; createdAt: string; deletedAt: string | null };
export type MediaFolder = { id: string; name: string; itemCount: number; createdAt: string };

export type GuestbookStatus = 'pending' | 'approved' | 'rejected';
export type GuestbookMessage = {
  id: string;
  author: string;
  content: string;
  noteStyle: number;
  status: GuestbookStatus;
  createdAt: string;
  reviewedAt: string | null;
  deletedAt: string | null;
  riskScore: number;
  moderationReasons: string[];
  moderationSource: 'automatic' | 'manual';
  visitorState: 'neutral' | 'trusted' | 'blocked';
};

export type CommentTargetType = 'post' | 'chatter' | 'moment' | 'page' | 'workshop';
export type SiteComment = {
  id: string;
  targetType: CommentTargetType;
  targetId: string;
  parentId: string | null;
  author: string;
  content: string;
  status: GuestbookStatus;
  isAdmin: boolean;
  createdAt: string;
  reviewedAt: string | null;
  deletedAt: string | null;
  riskScore: number;
  moderationReasons: string[];
  moderationSource: 'automatic' | 'manual';
  visitorState: 'neutral' | 'trusted' | 'blocked';
};

export type GrowthEventType = 'content' | 'active_day' | 'photo' | 'guestbook_review';
export type DailyMissionKey = 'publish_content' | 'upload_photo' | 'review_guestbook';

export type GrowthEvent = {
  id: string;
  eventType: GrowthEventType;
  sourceType: string;
  sourceId: string;
  expDelta: number;
  eventAt: string;
  metadata: Record<string, unknown>;
};

export type AchievementSnapshot = {
  level: number;
  posts: number;
  chatters: number;
  moments: number;
  photos: number;
  friends: number;
};

export type TreeAchievement = {
  id: string;
  title: string;
  group: 'level' | 'post' | 'chatter' | 'moment' | 'photo' | 'friend';
  condition: string;
  target: number;
  current: number;
  tier: number;
  unlockedAt: string | null;
};

export type TreeMission = {
  key: DailyMissionKey;
  label: string;
  progress: number;
  target: number;
  completedAt: string | null;
};

export type TreeRecord = {
  id: string;
  type: 'post' | 'chatter' | 'moment' | 'album' | 'project' | 'friend' | 'message';
  title: string;
  description: string;
  date: string;
  image: string;
  href: string;
  source?: 'site' | 'github';
  author?: string;
};

export type TreeOverview = {
  month: string;
  availableMonths: string[];
  level: number;
  title: string;
  totalExp: number;
  remainingExp: number;
  expNeededForNextLevel: number;
  progressPercent: number;
  todayExp: number;
  streakDays: number;
  activeDays: number;
  missions: TreeMission[];
  achievements: TreeAchievement[];
  recentUnlocks: TreeAchievement[];
  stats: { post: number; chatter: number; moment: number; photo: number; message: number; collection: number };
  records: TreeRecord[];
};
