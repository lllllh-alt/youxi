# 友戏：无需绑卡的公网体验

核查日期：2026-12-06。Cloudflare Quick Tunnel 能让朋友通过临时 HTTPS 地址访问本机友戏，无需 Cloudflare 账号、信用卡或域名。电脑、应用与隧道进程必须保持运行；这是临时体验方案。

官方说明：https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/

## 启动准备

需要 Node.js 24。下载官方 Windows amd64 工具并保存为项目目录的 .tools/cloudflared.exe：https://github.com/cloudflare/cloudflared/releases 。本次自动下载遇到连接中断，工具尚未安装完成。

在项目目录的 PowerShell 运行：

    powershell -ExecutionPolicy Bypass -File ./scripts/start-public-preview.ps1

终端会打印 https://随机名称.trycloudflare.com 。分享该地址即可体验；Ctrl+C 关闭，或电脑关机、休眠、断网后网站不可访问。再次启动网址通常会变化。端口 3000 已占用时，在命令末尾加 -Port 3001。

## 功能与数据

- 使用当前服务端与本机 SQLite 数据库，停止隧道不会删除帖子、房间和配额。
- 本地 .env 的模型配置仍生效；不配置模型时，固定示例与社区、多人剧情仍可用。隧道不提供免费 AI 调用。
- 生产模式使用 Secure Cookie；脚本首次生成会话密钥并保存在 .tools/preview-secret.txt，重启复用。不要上传 .tools/ 或 .env。
- 知道网址的人可以访问公开页面与社区，AI 仍要求邀请码。网址变化后浏览器需要重新建立站点会话。
- 保持 TRUST_CADDY=0，不信任隧道传来的 IP 头。现有按 IP 限流会合并隧道访问者，适合少量朋友体验。

官方限制：无在线时间保证、最多 200 个正在处理的请求、不支持 SSE、每次创建隧道更换域名。友戏当前采用普通 HTTP 和轮询，无需 SSE。中国大陆访问速度与可用性尚未验证。

## 平台核查结果

alwaysdata 定价页提供个人 Free 套餐，但当前注册页明确要求信用卡验证，未选作免绑卡方案。

- https://www.alwaysdata.com/en/pricing/
- https://www.alwaysdata.com/en/register/?p=2012

Render 和 Hugging Face 官方存储文档本次访问超时，尚未确认当前免费持久存储和免绑卡条件。不能承诺它们能直接承载完整友戏。

如果必须电脑关机后仍可访问，需要继续选择独立云托管。当前已准备脚本，尚未建立或验证公网隧道。
