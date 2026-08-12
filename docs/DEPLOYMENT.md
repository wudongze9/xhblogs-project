# 生产部署与运维

本文对应当前单机部署方式：Nginx → Next.js → SQLite，本机持久化目录保存数据库与上传媒体。

## 1. 目录约定

```text
/srv/xhblogs                 生产程序
/var/lib/xhblogs             持久化数据
/var/lib/xhblogs/uploads     上传文件
/var/lib/xhblogs/backups     数据库备份
/etc/xhblogs.env             生产环境变量
```

生产进程建议使用独立的 `xhblogs` 用户和用户组。源码更新不得覆盖 `/var/lib/xhblogs`。

## 2. 环境变量

参考项目根目录 `.env.example`。生产环境写入 `/etc/xhblogs.env`，建议权限为 `600`，所有者为 `root:root`。

必需变量：

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD_HASH`
- `ADMIN_COOKIE_SECURE`
- `XHBLOGS_DATA_DIR`
- `GUESTBOOK_HASH_SALT`

AI 助手可以在后台配置，也可以通过以下环境变量提供默认值：

- `AI_PROVIDER`
- `AI_API_KEY`
- `AI_BASE_URL`
- `AI_MODEL`

为兼容旧部署，`GEMINI_API_KEY` 和 `OPENAI_API_KEY` 仍可作为后备。后台保存的 AI 配置位于服务端 `site_secrets`，优先于环境变量且不会下发浏览器；SQLite 文件本身仍包含该密钥，因此必须严格限制数据库与备份权限。若密钥只能由运维人员掌握，应只使用环境变量，不要在后台保存。

## 3. 首次部署

```bash
cd /srv/xhblogs
npm ci
npm run build
systemctl daemon-reload
systemctl enable --now xhblogs.service
systemctl enable --now xhblogs-backup.timer
systemctl enable --now xhblogs-restore-drill.timer
nginx -t
systemctl reload nginx
```

对于 2 核 4GB 服务器，构建脚本使用 Webpack。建议启用至少 2GB Swap，并避免同时运行开发服务器和多个生产构建。

确认 `/var/lib/xhblogs` 可由 `xhblogs` 用户写入；程序目录只需要构建所需权限。

## 4. 更新部署

1. 备份源码版本、SQLite、uploads、环境变量、Nginx 和 systemd 配置。
2. 将新源码同步到 `/srv/xhblogs`，不要覆盖 `/var/lib/xhblogs`。
3. 执行 `npm ci` 和 `npm run build`。
4. 停止服务，替换构建产物，再启动服务。
5. 检查首页、后台登录、草稿/发布、评论提交与审核、媒体读取和 AI 降级。

常用检查：

```bash
systemctl status xhblogs.service
journalctl -u xhblogs.service -n 100 --no-pager
curl -I http://127.0.0.1:3000/
nginx -t
```

当前 `/api/test` 只能作为简单路由连通测试，不能代替数据库和上传目录健康检查。路线图建议后续拆分生存与就绪探针。

## 5. 备份与恢复

手动执行当前数据库备份：

```bash
systemctl start xhblogs-backup.service
journalctl -u xhblogs-backup.service -n 50 --no-pager
```

当前脚本会创建包含 SQLite 一致性快照、uploads 和 SHA-256 manifest 的完整恢复点，仅在全部文件成功后原子发布。配置 `RESTIC_REPOSITORY` 后会将恢复点加密上传，并执行 `7 daily / 5 weekly / 12 monthly` 保留策略。

生产备份至少应包含：

- `xhblogs.db` 的一致性快照；
- `uploads/` 的文件级备份；
- 环境变量、Nginx、systemd 的恢复清单；
- 文件校验和、备份时间和应用版本；
- 一份不在同一磁盘上的副本。

恢复顺序：

1. 使用 `npm run cms:verify -- <恢复点>` 验证备份。
2. 使用 `npm run cms:restore -- <恢复点> <空隔离目录>` 暂存恢复结果。
3. 停止应用，并显式切换到已验证的数据库和 uploads。
4. 确认所有者为 `xhblogs:xhblogs`，敏感文件权限不宽于 `600`。
5. 启动服务并检查日志、内容、图片、评论和后台登录。

至少每月做一次恢复演练。没有经过恢复验证的备份只能算“可能可用”。

## 6. 回滚

程序回滚只替换源码和 `.next`，不要直接删除或降级数据库。若新版本包含数据库迁移，应先阅读迁移说明，并使用部署前的完整备份验证旧版本是否仍兼容。

```bash
systemctl restart xhblogs.service
curl -I http://127.0.0.1:3000/
```

## 7. HTTPS 与反向代理

域名证书启用后：

1. Nginx 增加 443 配置并将 HTTP 重定向到 HTTPS。
2. 将 `ADMIN_COOKIE_SECURE` 改为 `true`。
3. 重启应用并重新登录后台。
4. 明确覆盖客户端传入的转发头，只把可信代理解析出的客户端地址传给应用。
5. 按站点资源实际情况配置 HSTS、CSP、`frame-ancestors`、`X-Content-Type-Options` 和 Referrer Policy。

不要直接复制严格 CSP 模板后上线；当前站点含外部图片、音乐和模型服务，应先在 Report-Only 模式观察，再逐项收紧。

## 8. AI 运维注意事项

- API Key 不得出现在浏览器、源码、普通日志或错误响应中。
- 自定义 Base URL 只填写可信服务。正式开放前应限制回环、内网和云元数据地址，除非明确启用本地模型模式。
- 默认会拒绝私网和保留地址；本地模型只能通过 `AI_PRIVATE_HOST_ALLOWLIST` 精确放行。
- 公网助手应增加同源校验、匿名访客限流、全局并发、每日请求/Token 额度和供应商超时。
- 默认不要记录访客完整对话；记录供应商、模型、耗时、Token、状态码和匿名请求 ID 即可。
- 当供应商不可用时，本地降级回答能保护体验，但运维侧必须能看到失败原因和降级次数。
- 设置 `XHBLOGS_SECRET_ENCRYPTION_KEY` 后运行 `npm run secrets:migrate`，把旧版明文 AI Key 转为 AES-256-GCM 信封；主密钥不得与数据库备份放在一起。

## 9. 配置模板

- systemd：`deploy/systemd/`
- Nginx：`deploy/nginx/xhblogs.conf`

模板中的域名、路径、用户和安全头需要按目标服务器调整。更完整的风险排序与验收标准见[系统架构审计与 AI 路线图](SYSTEM_ARCHITECTURE_AND_AI_ROADMAP.md)。
