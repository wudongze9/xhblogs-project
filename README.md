# 星辉手札 · 数字花园

一个基于 Next.js 16、React 19、TypeScript 和 SQLite 的可编辑个人博客。公开站点提供“幻想”和“暖简”两套主题；管理后台用于维护内容、媒体、音乐、评论、留言、相册、友链、项目、站点设置、个人档案和 AI 助手。

## 当前能力

- 文章、杂谈、说说和关于页面由 SQLite 统一管理，支持草稿、发布、撤回、历史版本和回收站。
- 首页统一展示内容并提供搜索、筛选和分页；归档页支持类型、年份、月份和标签筛选。
- Markdown 支持 GFM、数学公式、代码高亮和受控 HTML，并在输出前执行清洗。
- 媒体库支持多图上传、文件夹、路径复制、图片选择、裁剪、引用检查和延迟清理。
- 相册可从媒体库多选照片；友链和项目使用结构化表单维护。
- 音乐管理支持批量导入网易云歌曲、排序、置顶和默认播放；播放器会保存歌曲、进度和播放状态。
- 原生评论和留言不要求访客登录 GitHub，支持匿名限流、智能风险审核、批量处理、访客信任/屏蔽以及评论作者自助删除。
- AI 小猫助手支持 Gemini、OpenAI、DeepSeek、Qwen 和自定义 OpenAI 兼容服务；Key 只在服务端使用，未配置或供应商故障时使用本地回答。
- 灵境包含成长经验、每日任务、连续创作、徽章和程序化可视化档案。
- 单管理员认证包含 scrypt 密码哈希、数据库会话、HttpOnly Cookie、同源校验、Zod 校验和登录限流。

## 目录结构

```text
app/                  Next.js 页面、路由和 API
components/           公开站点组件
components/admin/     后台 UI 和编辑器
lib/                  SQLite、认证、校验、Markdown 和业务服务
public/               静态资源
scripts/              密码生成和数据备份脚本
content-sources/      已导入内容的只读来源备份
posts|chatters|moments/
                      旧版 Markdown 备份，不是运行时数据源
data/                 旧版 TypeScript 数据备份
deploy/               Nginx 与 systemd 部署模板
docs/                 部署、状态、架构审计和路线图
siteConfig.ts         首次初始化与故障恢复默认值
```

SQLite、上传文件、备份和真实密钥不应进入源码目录。生产数据默认保存在 `/var/lib/xhblogs`。

## 本地运行

要求 Node.js 20+。

```bash
cp .env.example .env.local
npm ci
npm run admin:credentials -- "你的强密码"
npm run dev
```

把凭据生成命令输出的用户名和密码哈希写入 `.env.local`，然后访问：

- 博客首页：`http://localhost:3000`
- 后台登录：`http://localhost:3000/admin/login`

不要把明文密码、密码哈希、API Key、SQLite 数据库或上传目录提交到仓库。

## 常用命令

```bash
npm run dev                 # 开发服务器
npm run lint                # ESLint
npm run build               # 生产构建与 TypeScript 检查
npm start -- -p 3000        # 启动生产构建
npm run cms:backup          # SQLite 一致性备份与媒体回收站清理
```

`npm run build` 固定使用 Webpack，以降低小型云服务器上的峰值内存。生产机建议保留至少 2GB Swap，并避免同时运行多个构建。

## 评论与留言

当前系统使用站内原生评论，不再依赖 Gitalk、GitHub Issues 或访客 GitHub 登录。

- 评论用于文章、杂谈和说说等内容页。
- 留言墙位于 `/guestbook`。
- 默认智能审核会自动公开正常互动，只将多链接、关注词和异常格式等可疑内容放入待审队列。
- 后台展示风险分数和命中原因，支持批量通过、拒绝、删除以及信任或屏蔽匿名访客。
- 系统仅保存加盐后的匿名访客指纹，不保存明文 IP。
- 建议为生产环境设置独立且随机的 `GUESTBOOK_HASH_SALT`。

## AI 助手配置

推荐在后台“站点设置 → AI 助手”中选择供应商、服务地址、模型并填写 API Key。密钥保存于服务端数据库的 `site_secrets`，不会通过公开配置接口下发到浏览器。

也可以使用环境变量提供默认值：

```dotenv
AI_PROVIDER=gemini
AI_API_KEY=
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
AI_MODEL=gemini-2.5-flash
```

为兼容旧部署，`GEMINI_API_KEY` 和 `OPENAI_API_KEY` 仍可作为后备值。若后台已经保存配置，后台值优先。公共 AI 接口会产生第三方调用成本，正式公开前应按[架构审计与路线图](docs/SYSTEM_ARCHITECTURE_AND_AI_ROADMAP.md)补充限流、并发和每日额度。

## 数据规则

- SQLite 是唯一运行时内容源。
- 公开查询只返回已发布且未删除的数据。
- 草稿预览仅管理员可访问。
- 普通删除进入回收站；永久删除需要二次确认。
- 内容保存时产生历史版本，每条最多保留最近 50 版。
- 数据库默认位于 `$XHBLOGS_DATA_DIR/xhblogs.db`，媒体位于 `$XHBLOGS_DATA_DIR/uploads`。
- 当前备份脚本只保证 SQLite 一致性备份；uploads 必须纳入独立备份，否则无法完整恢复网站。

## 生产部署

当前单机部署约定：

- 程序：`/srv/xhblogs`
- 持久化数据：`/var/lib/xhblogs`
- 环境变量：`/etc/xhblogs.env`
- systemd 服务：`xhblogs.service`
- 每日备份定时器：`xhblogs-backup.timer`
- Nginx：反向代理到 `127.0.0.1:3000`

详细步骤见[生产部署与运维](docs/DEPLOYMENT.md)，后台操作见[CMS 使用手册](CMS.md)，当前完成情况见[项目状态](docs/PROJECT_STATUS.md)。系统边界、风险和按价值排序的演进计划见[系统架构审计与 AI 路线图](docs/SYSTEM_ARCHITECTURE_AND_AI_ROADMAP.md)。

## 安全提醒

- 启用 HTTPS 后将 `ADMIN_COOKIE_SECURE` 设为 `true`。
- `/etc/xhblogs.env` 建议由 `root:root` 持有并设置为 `600`。
- 不要将 `.env.local`、数据库、uploads 或 backups 放入源码仓库。
- 自定义 AI Base URL 会由服务器发起请求，只配置可信地址。
- 部署后检查 systemd、Nginx、应用日志、后台登录、内容发布和媒体读取。
