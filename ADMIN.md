# UIBO 写作台

## 本机写作

在项目根目录执行 `node server/local.mjs`（Node.js 24），打开 [写作台](http://127.0.0.1:4173/admin/)。仅绑定本机回环地址，不要将本地端口公开或转发。首次打开请立即设置 12 至 128 个字符的管理员密码。登录有效期 8 小时，点击退出登录会立即注销该会话。关闭服务后，文章、草稿与图片保存在用户目录的 `.uibo-blog/blog.sqlite`，可在停服后复制此文件备份。

1. 填标题、分类、标签，输入 Markdown 正文。图片限 PNG、JPEG、GIF 或 WebP，单张不超过 5 MB。上传后获得公开图片链接，草稿图片也一样。删除文章不会删除可能复用的图片。
2. 点击「实时预览」检查排版。「保存草稿」仅自己可读。「发布文章」后刷新首页即可查看。已发布文章按 Ctrl + S 会直接更新线上内容。
3. 侧栏可搜索后台文章、编辑、撤回或永久删除。旧站 9 篇 Hexo 静态文章仍由原文件维护。新文章经浏览器调用 API 渲染，不自动改写 sitemap 或 RSS。
4. AI 摘要可选。配置环境变量 API_KEY、MODEL，API_BASE_URL 默认使用星驰中转站。确认后才会发送标题和正文前 7000 字。本地前台助手同样读取这些环境变量。可用 `node --env-file=.env server/local.mjs` 启动，切勿提交 .env。

## 当前线上站点（Cloudflare Pages）

生产项目为 `522tebogo-github-io`，分支为 `main`。站点位于 [jakobetharp.cloud](https://jakobetharp.cloud/)，[写作台](https://jakobetharp.cloud/admin/) 由 Cloudflare Access 单邮箱策略和独立后台密码双重保护。请从自定义域访问后台。默认 pages.dev 域没有 Access 身份，管理请求会被拒绝。

- Pages 生产环境绑定 `DB` 指向 D1 数据库 `uibo-blog`。包括 posts、admin_sessions、admin_limits、media_chunks 和 publication 索引。未开通 R2，上传的图片使用 D1 分块存储。若未来切换 R2，先迁移已有图片。
- 生产环境加密变量为 `ACCESS_TEAM`、`ACCESS_AUD` 和 `ADMIN_PASSWORD`。变更密码后重新部署。前台聊天走同域 `POST /api/chat`，与后台 AI 摘要共用服务端变量 `API_KEY`、`MODEL` 和 `API_BASE_URL`。聊天按每个运行实例、每个 IP 每分钟 10 次限流，不能作为全局计费上限。
- 本地部署使用 `npm ci`，然后 `npm run deploy:pages`。使用 Pages 控制台的绑定。独立 Workers 示例配置保存在 wrangler.toml.example。推送到 GitHub main 分支会触发 Pages 自动构建，构建命令为 `npm run build:pages`，输出目录为 `.site`。
- 本地和线上数据分离。下方一次性迁移的 R2 图片步骤仅适用于启用 R2 的独立部署。


## 独立 Workers 方案（非当前生产项目）

本方案用同一域名提供静态站点和 API。单独上传到 GitHub Pages 不能运行后台。以下操作需要有站点管理权限的 Cloudflare 账号。建议先用测试子域名，完成验收再切换正式域名。

1. 将 wrangler.toml.example 复制为 wrangler.toml。安装带 npm 的 Node.js 24，进入项目执行 `npm install`、`npx wrangler login`、`npm run build`。
2. 执行 `npx wrangler d1 create uibo-blog`。将返回的数据库 ID 写到 wrangler.toml 的 database_id，保留绑定名 DB。执行 `npx wrangler d1 execute uibo-blog --remote --file=server/schema.sql` 建表。
3. 需要上传图片时执行 `npx wrangler r2 bucket create uibo-images`，取消 wrangler.toml 末尾 R2 三行的注释。保持桶为私有，图片由 /media/ 提供。
4. 在 Cloudflare Zero Trust 建立自托管 Access 应用，覆盖同一测试域名的 /admin 和 /admin/*，确保管理接口也在保护范围。仅允许你的邮箱登录，可使用邮箱一次性验证码。填写 wrangler.toml 的 ACCESS_TEAM（团队子域名前缀）和 ACCESS_AUD（该应用的 AUD）。两个路径使用同一个应用。Worker 会核验签发方、签名、有效期和受众，缺少有效身份时拒绝访问。
5. 将下列配置放在 wrangler.toml 顶部、[assets] 前，替换为你在 Cloudflare 管理的真实可用子域名。然后执行 `npm run deploy`。每次更新前端或 Worker 后重新执行此命令。不要给 /api/*、/admin/* 配置强制缓存。

```toml
routes = [{ pattern = "blog-test.example.com", custom_domain = true }]
```

6. 部署后执行 `npx wrangler secret put ADMIN_PASSWORD`，按提示输入 12 至 128 个字符的后台密码。线上先通过 Access，再输入该密码。已有 D1 需重新执行第 2 步的建表语句以添加会话表。未配置密码时管理入口会拒绝访问。可选的 AI 摘要需要在 [vars] 中填入 MODEL，使用 `npx wrangler secret put API_KEY` 设置新密钥。不要把密钥写入仓库。前台助手仅接受同域请求。
7. 使用无痕窗口验证首页可读，/admin/ 要求登录，未经授权的 /admin/api/posts 不返回数据。登录后测试草稿、图片和发布，再决定是否切换正式域名。

## 一次性迁移本机文章

本地与云端是独立数据库。在本机执行 `node server/export.mjs`。它在用户目录生成带时间戳的私有导出目录，包括草稿，切勿提交到仓库。若存在 upload.txt，在项目目录逐条执行其中的 R2 上传命令。若存在 posts.sql，执行 `npx wrangler d1 execute uibo-blog --remote --file="导出目录的完整路径/posts.sql"`。仅导入云端没有的文章 ID，已有文章不覆盖。迁移后在云端继续编辑，两端不会自动同步。

参考 [Cloudflare Access JWT 验证](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)、[Workers 静态资源](https://developers.cloudflare.com/workers/static-assets/binding/)、[D1 API](https://developers.cloudflare.com/d1/worker-api/prepared-statements/)。
