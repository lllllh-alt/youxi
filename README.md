# 友戏 YOUXI

**开口练中文，交友更有戏。**

友戏是面向成年人的中文表达与社交网站：使用 AI 改写句子，在日常情景中练习对话，也可以在社区交流、寻找队友，与其他玩家共同演绎故事。

当前云端版本要求用户自带 DeepSeek API Key，模型调用费用由用户自己的 DeepSeek 账户承担。

## 功能

| 功能 | 说明 |
| --- | --- |
| 改一句 | 根据对话对象、目的、场合和背景，提供推荐表达、语气解读、修改理由和备选说法。 |
| 单人练习 | 校园、购物、租房等情景对话，每场最多 8 轮，支持提示和练习反馈。 |
| 固定示例 | 无需密钥，体验预写的改写与对话内容，明确标注为非 AI。 |
| 社区论坛 | 发布讨论、问题和组队信息，支持回复、举报和删除自己的帖子。 |
| 多人剧情 | 创建 2～4 人房间，通过房间码邀请好友，加入公开房间或随机匹配。 |

社区发布与多人剧情要求用户确认已年满 18 岁。

## 在线使用

[打开友戏](https://youxi.youxi-lzh1125.workers.dev)

网站运行在 Cloudflare 云端，不依赖开发者电脑开机。不同地区、网络的实际访问情况需要验证。

### 连接自己的 AI

1. 登录 [DeepSeek 开放平台](https://platform.deepseek.com/)，确认账户余额。
2. 在 [API Keys](https://platform.deepseek.com/api_keys) 创建专用密钥。
3. 点击友戏右上角“连接自己的 AI”。
4. 输入密钥，确认费用与密钥传递方式。
5. 开始改写或单人练习，首次调用时由 DeepSeek 校验密钥。

每次改写、对话、提示或 AI 反馈都会消耗模型用量，费用从用户自己的账户扣除，参见 [官方价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing)。

密钥只保留在当前页面内存，刷新、关闭或点击“断开并清除密钥”后清除。调用时通过 HTTPS 临时传给友戏后端，再转发给 DeepSeek；不写入数据库或日志。不保存在浏览器本地存储。数据库仅保存用于配额管理的密钥 HMAC 标识。请只在信任的站点与设备输入密钥。

### 改写与练习

进入“改一句”，输入原句，选择对象、目的和场合，可补充背景。点击“看看怎么说”，查看结果，也可以选择一句带入练习。

进入“单人练习”选择场景，按角色与目标发送回复。需要帮助时使用提示，完成后点击“结束并看反馈”。AI 反馈仅根据练习记录生成，不代表现实沟通结果。

没有密钥也可以点击“试试固定示例”或“试玩固定对话”，不会产生模型费用。

### 社区与多人剧情

确认成年后，使用化名发布帖子、回复或创建房间。多人房间可以通过房间码邀请好友，也可以加入公开房间或随机匹配。房间每 5 秒轮询同步。

帖子、回复、举报、房间和剧情消息会持久保存。避免发布真实姓名、地址或联系方式。AI 练习正文和模型回复不写入友戏数据库或日志；模型服务商的数据处理以其条款为准。

## 技术栈

Node.js 24、原生 HTML/CSS/JavaScript、Node 内置 SQLite、Cloudflare Workers 和 SQLite-backed Durable Objects。支持 Docker Compose 与 Caddy 部署。应用没有第三方运行依赖；云端部署使用 Wrangler 工具。

## 本地运行

安装 Node.js 24（含 npm），克隆本仓库并进入目录：

~~~bash
npm ci
~~~

复制配置模板：

~~~bash
# macOS / Linux
cp .env.example .env
~~~

~~~powershell
# Windows PowerShell
Copy-Item .env.example .env
~~~

在 .env 设置用户自带密钥模式：

~~~dotenv
AI_BYOK=1
AI_CHAT_URL=https://api.deepseek.com/chat/completions
AI_MODEL=deepseek-flash
AI_JSON_MODE=1
AI_DISABLE_THINKING=1
AI_TIMEOUT_MS=30000
AI_API_KEY=
INVITE_CODES=
SESSION_SECRET=替换为至少32个字符的随机值
~~~

生成会话密钥：

~~~bash
node --input-type=module -e "import {randomBytes} from 'node:crypto'; console.log(randomBytes(32).toString('hex'));"
~~~

复制输出到 SESSION_SECRET，再启动：

~~~bash
npm run dev
~~~

打开 http://127.0.0.1:3000 。用户自带密钥模式忽略站点 AI_API_KEY，当前前端按此模式设计。固定示例、社区和剧情无需模型密钥。

## 测试与构建

~~~bash
npm test
npm run build
cd dist
npm start
~~~

当前 12 项后端测试覆盖密钥隔离、禁止使用站点密钥回退、模型返回校验、错误与超时、限流、配额持久保存、社区权限及多人剧情。测试使用模拟模型，不产生模型费用。尚未完成真实用户密钥的端到端调用验证。

## Cloudflare 部署

~~~bash
npm install --save-dev wrangler
npx wrangler login
npx wrangler secret put SESSION_SECRET
npx wrangler deploy --dry-run
npx wrangler deploy
~~~

SESSION_SECRET 输入至少 32 个字符的随机值。检查 wrangler.jsonc 中的 Worker 名称、静态资源和 Durable Object 配置。首次部署可能需要在控制台初始化 workers.dev 子域名。终端将输出你自己的站点地址。

用户自带密钥模式不需要公共 AI_API_KEY 和邀请码。已有公共密钥时删除：

~~~bash
npx wrangler secret delete AI_API_KEY
~~~

后续更新运行 npm test 后再次执行 npx wrangler deploy。云端使用独立数据库，不会自动上传本机数据库。不要删除 Durable Object 命名空间或随意修改对象名。

详细说明见 [云端部署说明](./DEPLOY_CLOUDFLARE.md)。服务器和 Docker 方案见 [部署说明](./DEPLOY_FREE.md)。

## 费用与限制

模型费用由用户支付，托管资源仍属于部署者的 Cloudflare 账号。当前使用免费托管计划，受平台额度限制；全站默认每天最多 100 次 AI 请求，每个密钥也有配额。已开始的上游请求失败时，也可能计入应用配额或模型费用。

房间轮询消耗动态请求和数据库读取。当前适合小规模体验；扩大使用前需要容量验证、数据备份与社区审核、封禁、申诉流程。

- [Workers 定价](https://developers.cloudflare.com/workers/platform/pricing/)
- [Durable Objects 定价](https://developers.cloudflare.com/durable-objects/platform/pricing/)

## 目录

~~~text
public/          页面、样式、交互与固定内容
server/          后端、模型、配额、社区和剧情
cloudflare/      云端入口与数据库适配
scripts/         构建、备份与验证工具
test/            测试与模拟模型
wrangler.jsonc   Cloudflare 部署配置
Dockerfile       容器构建
compose.yaml     Docker 服务配置
Caddyfile        HTTPS 配置
.env.example     配置模板
~~~

## 上传与贡献

不要提交 .env、.dev.vars、API Key、真实邀请码、数据库、日志、备份或 .tools 本机工具目录。.gitignore 已排除这些文件，.env.example 保留为模板。

提交前检查 git status 和 git diff --cached，确保不含私密数据。欢迎通过 Issues 反馈问题，或提交 Pull Request。提交前运行 npm test 和 npm run build。
