<div align="center">

# 栈间漫游 · Agent 实验室

一个不只负责“展示文章”的全栈个人博客：双主题视觉、内容管理、原生评论、云端音乐、照片墙、AI 助手，以及把创作历程做成可探索星域的「忆航系统」。

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![SQLite](https://img.shields.io/badge/SQLite-local--first-003B57?logo=sqlite)](https://www.sqlite.org/)
[![License](https://img.shields.io/badge/license-private-lightgrey)](#开源说明)

如果这个项目给了你一点灵感，欢迎点一个 **Star**。它会成为我继续完善这个项目最直接的动力。

</div>

[![幻想主题首页](docs/images/home-fantasy.png)](docs/images/home-fantasy.png)

<p align="center"><sub>点击图片可查看 1920 × 945 原图</sub></p>

## 为什么做这个项目

很多个人博客最终只剩下一套文章模板。我更想做一个真正属于自己的数字空间：既能认真写技术文章，也能记录说说、照片和音乐；既有完整的后台与数据安全边界，也保留一点浪漫和可探索性。

因此，这个项目同时关注三件事：

- **内容表达**：文章、杂谈、说说、项目、照片与音乐统一组织。
- **沉浸体验**：幻想 / 暖简双主题、环境动画、全局播放器与响应式布局。
- **工程可靠性**：SQLite 持久化、权限校验、AI 限额与 SSRF 防护、可验证备份、健康检查和 CI。

## 界面预览

### 两套主题，一个内容世界

首页支持「幻想」与「暖简」两种完整视觉方案，而不是简单切换颜色。主题状态会保留，并贯穿导航、内容卡片、播放器和环境效果。

<details open>
<summary><strong>幻想主题</strong> · 深空色彩、流萤与沉浸式内容仪表盘</summary>

[![幻想主题首页](docs/images/home-fantasy.png)](docs/images/home-fantasy.png)

</details>

<details>
<summary><strong>暖简主题</strong> · 明亮留白、天气卡片与杂志式内容布局</summary>

[![暖简主题首页](docs/images/home-warm.png)](docs/images/home-warm.png)

</details>

### 忆航星域

把文章、杂谈、说说、照片和留言转化成成长经验与星域档案。「忆晶培育舱」用于回望创作轨迹，「帝江号档案舰」则通过五个舰体舱区浏览真实内容。

#### 忆晶培育舱

文章、杂谈与说说会随月份凝结为不同颜色的忆晶。它既是创作成长的可视化，也是进入当月内容的另一条路径。

| 日间培育舱 | 夜间培育舱 |
| --- | --- |
| [![日间忆晶培育舱](docs/images/crystal-nursery-light.png)](docs/images/crystal-nursery-light.png) | [![夜间忆晶培育舱](docs/images/crystal-nursery-dark.png)](docs/images/crystal-nursery-dark.png) |

#### 帝江号档案舰

选择研究甲板、通讯舰岛、观测雷达、访客接收舱或机库收藏，即可沿舰体标记查阅对应档案。

[![忆航星域与帝江号档案舰](docs/images/yihang-archive.png)](docs/images/yihang-archive.png)

### 无需第三方登录的站内评论

访客无需注册 GitHub 即可参与讨论；系统提供匿名访客、作者标识、回复、风险审核、限流和访客自助删除能力。

评论系统同样适配两套视觉主题，表单、回复关系和作者标识在日间与夜间都保持清晰。

| 日间评论 | 夜间评论 |
| --- | --- |
| [![日间站内评论](docs/images/comments-light.png)](docs/images/comments-light.png) | [![夜间站内评论](docs/images/comments-dark.png)](docs/images/comments-dark.png) |

### 云端音乐

播放器包含唱片封面、歌词 / 歌单切换、搜索与全局播放条；歌曲、播放进度和播放状态会在页面切换与刷新后恢复。

[![云端音乐与歌单](docs/images/music-light.png)](docs/images/music-light.png)

### 光影画廊

照片墙不只是规则网格，而是用相片堆叠、环境背景、主题动画和搜索构成沉浸式画廊；日间与夜间拥有不同氛围。

| 日间画廊 | 夜间画廊 |
| --- | --- |
| [![日间光影画廊](docs/images/photowall-light.png)](docs/images/photowall-light.png) | [![夜间光影画廊](docs/images/photowall-dark.png)](docs/images/photowall-dark.png) |

## 主要能力

- 文章、杂谈、说说和关于页面由 SQLite 统一管理，支持草稿、发布、撤回、历史版本和回收站。
- Markdown 支持 GFM、KaTeX 数学公式、代码高亮和受控 HTML，并在输出前进行内容清洗。
- 媒体库支持文件夹、多图上传、裁剪、引用检查和延迟清理。
- 音乐管理支持网易云歌曲批量导入、排序、置顶和默认播放，播放状态跨页面与刷新保存。
- 原生评论与留言支持匿名审核、风险评分、批量处理、可信访客和屏蔽访客。
- AI 小猫助手支持 Gemini、OpenAI、DeepSeek、Qwen 与自定义 OpenAI-compatible 服务。
- AI 接口具备访客/全站限额、持久化计数、并发控制、超时、本地降级、SSRF 防护和密钥加密。
- 搜索使用 SQLite FTS5，公开内容支持全文检索、分类筛选和稳定分页。
- 提供 sitemap、robots、RSS、健康检查、结构化恢复点与 restic 异地备份能力。
- 单管理员 CMS 覆盖内容、媒体、音乐、评论、留言、相册、友链、项目和站点配置。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| Web | Next.js 16、React 19、TypeScript 5、Tailwind CSS 4 |
| 数据 | SQLite、better-sqlite3、FTS5 |
| 内容 | Tiptap、Unified、Remark / Rehype、KaTeX、Highlight.js |
| 视觉 | Framer Motion、Three.js、React Three Fiber |
| 校验与测试 | Zod、Vitest、ESLint、GitHub Actions |
| 部署 | Node.js 20、Nginx、systemd、restic |

## 快速开始

环境要求：Node.js 20+。

```bash
git clone https://github.com/wudongze9/xhblogs-project.git
cd xhblogs-project
npm ci
```

复制环境变量模板：

```bash
cp .env.example .env.local
npm run admin:credentials -- "请替换为你的强密码"
```

将生成的管理员密码哈希和用户名写入 `.env.local`，然后启动：

```bash
npm run dev
```

- 公开站点：<http://localhost:3000>
- 管理后台：<http://localhost:3000/admin/login>

不要提交 `.env.local`、API Key、管理员密码哈希、SQLite 数据库、uploads 或备份文件。

## 常用命令

```bash
npm run dev              # 开发服务器
npm run typecheck        # 路由类型与 TypeScript 检查
npm run lint             # ESLint
npm test                 # Vitest 单元与集成测试
npm run build            # Webpack 生产构建
npm run smoke            # 生产烟测
npm run cms:backup       # 创建数据库与媒体恢复点
npm run cms:verify -- PATH
npm run cms:restore -- SRC DEST
```

## 数据与安全边界

- SQLite 是唯一运行时内容源，公开查询只返回已发布且未删除的内容。
- 管理员认证使用 scrypt 密码哈希、SQLite Session、HttpOnly Cookie 和同源校验。
- AI API Key 以 AES-256-GCM 信封格式存储，主密钥通过环境变量独立提供。
- 自定义 AI 地址会解析 A / AAAA 记录并阻止回环、私网、链路本地、云元数据与重定向目标。
- 备份恢复点包含一致性数据库快照、uploads、manifest 与 SHA-256 校验信息。
- 恢复默认进入隔离目录，不会直接覆盖生产数据。

## 项目结构

```text
app/                  页面、Route Handlers 与服务端入口
components/           公开站点与后台组件
lib/                  数据、认证、搜索、安全与领域服务
public/               静态资源
scripts/              凭据、备份、恢复、迁移与烟测脚本
tests/                单元与 API 集成测试
deploy/               Nginx 与 systemd 部署模板
docs/                 部署、架构、状态与展示图片
```

## 部署与文档

- [生产部署与运维](docs/DEPLOYMENT.md)
- [CMS 使用手册](CMS.md)
- [项目状态](docs/PROJECT_STATUS.md)
- [系统架构审计与 AI 路线图](docs/SYSTEM_ARCHITECTURE_AND_AI_ROADMAP.md)

推荐部署顺序：完整备份 → CI 构建 → 迁移预检 → 应用切换 → readiness → 核心烟测。

## Roadmap

- [x] 双主题公开站点与响应式布局
- [x] SQLite CMS、媒体库、原生评论与音乐管理
- [x] 忆航星域与帝江号档案舰
- [x] AI 限额、SSRF 防护和密钥加密
- [x] Vitest、CI、生产构建与烟测
- [x] FTS5 搜索、RSS、sitemap 与恢复点备份
- [ ] 继续降低首页客户端 JavaScript 与视觉组件开销
- [ ] 丰富忆航系统的月度回顾与内容关联
- [ ] 完善可复用的初始化向导与部署体验

## Star History

如果你喜欢这个项目的设计或实现方式，可以点击右上角的 **Star** 收藏。也欢迎在 Issue 中分享建议或你的部署成果。

[![Star History Chart](https://api.star-history.com/svg?repos=wudongze9/xhblogs-project&type=Date)](https://star-history.com/#wudongze9/xhblogs-project&Date)

## 致谢与上游项目

本项目基于 [heiehiehi/XinghuisamaBlogs](https://github.com/heiehiehi/XinghuisamaBlogs) 进行二次开发。感谢原作者提供 XHBlogs 的设计与工程基础。

当前版本在原项目基础上继续改造了 SQLite 数据层、原生评论、音乐状态恢复、AI 安全边界、备份恢复、全文搜索、CI，以及「忆航星域 / 忆晶培育舱 / 帝江号档案舰」等功能与视觉体验。

上游项目采用 [CC BY-NC 4.0](https://github.com/heiehiehi/XinghuisamaBlogs/blob/main/LICENSE) 许可。使用和分发本项目时，请同时保留原作者署名、上游项目链接和修改说明，并遵守非商业用途限制。

## 开源说明

本仓库是基于上游项目的二次开发版本，上游内容继续受 CC BY-NC 4.0 约束。仓库当前尚未附带单独的 LICENSE 文件；在进一步明确新增代码的授权方式前，请勿将本项目用于商业用途，并请确认图片、字体、音乐及其他内容素材拥有相应使用授权。

---

<div align="center">

**如果它让你想到“个人博客原来还可以这样做”，欢迎点一个 Star。**

</div>
