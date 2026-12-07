# 友戏独立云端部署

最新发布：2026-12-07，用户自带密钥版本 5f1d294d-0730-4fd1-9931-da4df5619edb。

2026-12-07 已成功发布：https://youxi.youxi-lzh1125.workers.dev 。部署版本 1dbdb457-eda9-4799-831f-cb65366b3a53。发布接口确认成功，但本机直连出现 TLS 错误/连接超时，尚未验证公众网络上的实际访问。Cloudflare 本地运行器已关闭，站点不依赖本机进程。

方案：Cloudflare Workers 静态资源和 HTTP 后端，SQLite-backed Durable Object 持久保存社区、房间与配额。部署成功后电脑可以关机。当前云端使用独立的新数据库，本机 data/youxi.sqlite 不会自动上传。

官方介绍明确免费开始无需信用卡：https://www.cloudflare.com/developer-platform/products/workers/

配置文件是 wrangler.jsonc；cloudflare/worker.js 负责云端入口，cloudflare/database.js 适配持久 SQL。原来的本机与 Docker 方式仍可使用。已验证 Cloudflare 本地运行器的社区、权限、房间消息和重启后保存，以及原有 10 项后端测试。

## 更新发布

本机部署工具位于 .tools/cloudflare/node_modules/wrangler/bin/wrangler.js。

    node .tools/cloudflare/node_modules/wrangler/bin/wrangler.js deploy

部署前验证：

    node --test test/server.test.js test/social.test.js
    node .tools/cloudflare/node_modules/wrangler/bin/wrangler.js deploy --dry-run

本地云端预览：

    node .tools/cloudflare/node_modules/wrangler/bin/wrangler.js dev --local --port 8787
    node scripts/cloudflare-check.js

验证脚本会向本地数据库写入合成房间与消息，仅用于本地运行器。不要对真实公众站点重复运行。

## 模型配置

已切换到用户自带密钥模式（AI_BYOK=1）。公共 AI_API_KEY 已从云端删除，后端只使用用户每次请求提供的密钥，绝不回退到站点密钥。用户在“连接自己的 AI”中输入 DeepSeek API Key 并同意费用与传递方式。密钥仅保留在页面内存，刷新、关闭或断开后清除；HTTPS 请求临时传给友戏服务器并转发给固定 DeepSeek 接口。数据库仅存密钥的 HMAC 配额标识，不存原始密钥，日志不记录密钥或模型正文。

维护者无需配置 AI_API_KEY 或邀请码。旧邀请码在此模式不可用；固定示例、社区和多人剧情无需模型密钥。12 项后端测试通过，包含无密钥拒绝、不同用户密钥隔离及站点密钥禁止回退验证。未使用真实付费密钥进行测试。

## 免费额度与运行

2026-12-07 核查：Workers Free 每日 100,000 个动态请求、每次 10 ms CPU；Durable Objects 免费层包含每日 100,000 请求、13,000 GB-s 时长、每日 500 万行读取和 10 万行写入。免费总存储限制请以官方当前文档为准。超过免费层额度会导致请求或存储操作失败，需等待额度重置或调整使用量；本次没有开通付费计划。

- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/durable-objects/platform/pricing/

房间目前每 5 秒轮询，持续打开的页面会消耗动态请求和数据库读取。此架构适合早期小规模体验，所有动态操作集中在一个 Durable Object；大规模使用需另做容量与性能调整。公网实际速度尤其中国大陆网络需要实测，不能保证所有网络均可访问。

不要删除 YOUXI_STATE 命名空间或更改 youxi-v1 对象名，否则会切换或丢失原有数据。原来的 Node SQLite 热备份脚本不能直接备份云端对象；Cloudflare 持久存储可使用平台提供的恢复工具，后续应补充定期导出方案。
