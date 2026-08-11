import { z } from 'zod';

const shortText = z.string().trim().max(120);
const optionalLink = z.string().trim().max(2048).refine((value) => {
  if (!value || value.startsWith('/')) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}, '请输入 http(s) 地址或以 / 开头的站内路径');

const optionalGoogleContact = z.string().trim().max(2048).refine((value) => {
  if (!value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}, 'Google 账号请输入邮箱或完整的 http(s) 主页地址');

export const editableProfileSchema = z.object({
  title: z.string().trim().min(1, '网站标题不能为空').max(120),
  faviconUrl: optionalLink,
  authorName: z.string().trim().min(1, '显示名称不能为空').max(80),
  bio: z.string().trim().min(1, '个人简介不能为空').max(1000),
  avatarUrl: z.string().trim().min(1, '头像地址不能为空').max(2048),
  navTitle: shortText,
  navSuffix: shortText,
  navAfter: shortText,
  social: z.object({
    github: optionalLink,
    gitee: optionalLink,
    google: optionalGoogleContact,
    email: shortText,
    qq: shortText,
    wechat: shortText,
    xiaohongshu: optionalLink,
  }),
});

export type EditableProfile = z.infer<typeof editableProfileSchema>;
