import { z } from 'zod';

const text = z.string().trim();
const link = z.string().trim().max(2048).refine((value) => {
  if (!value || value.startsWith('/')) return true;
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}, '链接格式不正确');

export const contentInputSchema = z.object({
  kind: z.enum(['post', 'chatter', 'moment', 'about']),
  slug: text.min(1).max(160).regex(/^[a-zA-Z0-9_-]+$/, 'slug 只能包含字母、数字、下划线和连字符'),
  title: text.max(200),
  description: text.max(1000).default(''),
  content: z.string().max(1_000_000),
  cover: link.default(''),
  tags: z.array(text.min(1).max(60)).max(30).default([]),
  mood: text.max(120).default(''),
  location: text.max(200).default(''),
  images: z.array(link).max(30).default([]),
  status: z.enum(['draft', 'published']).default('draft'),
  date: z.string().trim().min(1).max(40),
});

export const albumInputSchema = z.object({
  id: text.min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/), title: text.min(1).max(160),
  description: text.max(1000).default(''), cover: link.default(''), date: text.max(40).default(''),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  photos: z.array(z.object({ id: text.max(120).default(''), url: link.refine(Boolean, '图片不能为空'), caption: text.max(300).default(''), sortOrder: z.number().int().min(0).default(0) })).max(300).default([]),
});
export const friendInputSchema = z.object({ id: text.min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/), name: text.min(1).max(120), url: link.refine(Boolean), description: text.max(500), avatar: link, themeColor: text.max(80).default('rgba(99, 102, 241, 0.5)'), sortOrder: z.number().int().min(0).default(0) });
export const projectInputSchema = z.object({ id: text.min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/), name: text.min(1).max(160), description: text.max(2000), icon: text.max(40).default('🚀'), githubUrl: link, tags: z.array(text.min(1).max(60)).max(30).default([]), sortOrder: z.number().int().min(0).default(0) });

export const commonSettingsSchema = z.object({
  useGradient: z.boolean(), themeColors: z.array(z.string().trim().max(40)).min(2).max(8),
  bgImages: z.array(link).max(20), defaultPostCover: link, photoWallImage: link,
  photoWallImages: z.array(link).min(1, '照片墙至少保留一张预览图').max(20),
  cloudMusicIds: z.array(text.min(1).max(40)).max(50), danmakuList: z.array(text.min(1).max(100)).max(100),
  chatterTitle: text.max(120), chatterDescription: text.max(300), friendLinkApplyFormat: z.string().max(3000),
  buildDate: text.max(40), icpConfig: z.object({ name: text.max(120), link }), enableLevelSystem: z.boolean(),
  interactionModeration: z.object({
    mode: z.enum(['smart', 'review_all', 'open']),
    reviewKeywords: z.array(text.min(1).max(60)).max(100),
    blockedKeywords: z.array(text.min(1).max(60)).max(100),
    trustedDomains: z.array(text.min(1).max(253).regex(/^[a-zA-Z0-9.-]+$/, '可信域名格式不正确')).max(50),
  }),
  weatherLocation: z.object({
    name: text.min(1, '所在地名称不能为空').max(100),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    timezone: text.min(1).max(80),
  }),
});

export const musicSettingsSchema = z.object({
  ids: z.array(text.regex(/^\d{1,20}$/, '网易云歌曲 ID 只能包含数字')).max(50, '歌单最多 50 首')
    .refine((ids) => new Set(ids).size === ids.length, '歌单中不能有重复歌曲'),
});

export type ContentInput = z.infer<typeof contentInputSchema>;

export const guestbookInputSchema = z.object({
  author: text.max(30).default(''),
  content: text.min(1, '请写下想说的话').max(200, '留言最多 200 个字'),
  website: z.string().max(0).optional().default(''),
});

export const commentTargetSchema = z.object({
  targetType: z.enum(['post', 'chatter', 'moment', 'page', 'workshop']),
  targetId: text.min(1, '评论目标不能为空').max(240),
});

export const siteCommentInputSchema = commentTargetSchema.extend({
  author: text.max(30).default(''),
  content: text.min(2, '请至少写下两个字').max(1000, '评论最多 1000 个字'),
  parentId: z.string().uuid().nullable().optional().default(null),
  website: z.string().max(0).optional().default(''),
});
