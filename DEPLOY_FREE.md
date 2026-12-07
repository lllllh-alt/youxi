# 友戏免费个人部署

这份说明使用 Oracle Cloud Infrastructure（OCI）的 Always Free Linux 虚拟机运行现有 Docker Compose 配置，并用 DuckDNS 免费子域名和 Caddy 自动配置 HTTPS。它保留 SQLite 数据卷，适合个人试运行。

OCI Always Free 目前在账户的 home region 提供合计 2 OCPU、12 GB 内存额度，另有 200 GB 区块存储额度。部署时选择页面明确标记为 Always Free Eligible 的资源，并将 VM 限制在 1 OCPU、6 GB 内存和默认 50 GB 启动卷。免费资源只在 home region 适用，创建 VM 时也可能遇到容量不足。免费套餐条款和可用额度可能调整，创建前请在 OCI 控制台复核。

OCI 免费套餐说明见 [Oracle Cloud Free Tier](https://www.oracle.com/cloud/free/) 和 [Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)。DuckDNS 提供免费动态 DNS 子域名，更新接口见 [DuckDNS API 说明](https://www.duckdns.org/spec.jsp)。

## 需要准备

- 一个 OCI 账户。注册需本人提供有效联系和账单信息，以及信用卡或可作信用卡使用的借记卡进行验证。Oracle 可能临时预授权，官方说明这类验证冻结通常会在 3–5 天内由银行撤销，不构成实际扣款。
- 一个 DuckDNS 子域名，例如 `youxi-demo.duckdns.org`。
- 一台 Windows、macOS 或 Linux 电脑，用来上传项目文件并通过 SSH 维护服务器。
- 若要开放真实 AI 功能，还需要兼容接口的模型服务商和 API 密钥。服务器免费不代表模型调用免费。没有模型配置时，固定示例、社区和多人剧情仍可使用。

## 1. 创建 Always Free VM

在 OCI 控制台的 home region 创建 Compute Instance，选择 Ubuntu Arm64 镜像和 `VM.Standard.A1.Flex`。配置 1 OCPU、6 GB 内存、默认 50 GB 启动卷，并确认页面显示 Always Free Eligible。

使用公有子网并分配公网 IPv4。创建网络安全规则，只开放 TCP 80 和 443 给 `0.0.0.0/0`。TCP 22 仅允许你当前的公网 IP 访问。不要开放应用端口 3000。把 OCI 生成或你上传的 SSH 私钥保存在自己的电脑上，不要发到聊天或放入项目压缩包。

Always Free 资源需要留在 home region 和规定额度内。不要创建标记为付费的资源，也不要把账户切换到按量付费方案来绕过免费实例容量限制。OCI 官方说明 Always Free VM 可能受区域容量影响。账户连续 30 天或更久无活动可能被视为弃用并暂停或终止，因此请定期登录控制台并把唯一数据备份留在 VM 以外的位置。

## 2. 配置免费域名和 HTTPS

在 DuckDNS 注册一个子域名，把它的 IPv4 地址设为 OCI 实例的公网 IPv4。若实例公网 IP 变化，回到 DuckDNS 更新记录。DuckDNS 也提供 HTTPS 更新接口，可按其官方说明配置定时更新。

在 OCI 子网的安全规则和 Ubuntu 防火墙中都允许 TCP 80、443 入站。SSH 连接服务器后安装 Docker Engine 与 Docker Compose plugin，按 [Docker 官方 Ubuntu 安装说明](https://docs.docker.com/engine/install/ubuntu/) 操作。

确认域名解析到服务器后，Caddy 会通过 HTTP-01 验证申请 HTTPS 证书。证书自动续期。首次启动前确保公网 DNS 已解析正确，且外网可以连接服务器的 TCP 80 和 443。

## 3. 上传并启动友戏

已准备好可上传的源码包 [youxi-deploy-20261206.zip](./dist/youxi-deploy-20261206.zip)。它包含 Docker 部署配置和应用源码，不包含本机 `.env`、`data`、数据库备份或 `.git`。在项目目录的 Windows PowerShell 中使用自己的 OCI SSH 私钥和 VM 公网 IP 上传：

```powershell
scp -i "C:\path\to\oci-key.key" .\dist\youxi-deploy-20261206.zip ubuntu@your-vm-ip:/home/ubuntu/
```

SSH 登录 VM 后解压到部署目录：

```bash
sudo mkdir -p /srv/youxi
sudo chown ubuntu:ubuntu /srv/youxi
unzip ~/youxi-deploy-20261206.zip -d /srv/youxi
cd /srv/youxi
```

如果服务器没有 `unzip`，先安装 `unzip` 软件包。不要上传本机的 `.env`、`data`、数据库备份或 `.git` 目录。

在服务器执行：

```bash
cd /srv/youxi
umask 077
cp -n .env.example .env
chmod 600 .env
openssl rand -hex 32
nano .env
```

至少填写以下值：

```dotenv
DOMAIN=youxi-demo.duckdns.org
ACME_EMAIL=你的邮箱
SESSION_SECRET=上一步生成的随机值
INVITE_CODES=
AI_CHAT_URL=
AI_MODEL=
AI_API_KEY=
```

保存 `.env` 后运行：

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 app caddy
curl -fsS https://你的域名/healthz
```

打开 `https://你的域名` 检查首页。`app_data` Docker volume 用于持久保存 SQLite 数据。更新代码时先备份数据，再运行 `docker compose up -d --build`。不要使用 `docker compose down -v`，这会删除命名数据卷。

## 4. 备份 SQLite 数据

在服务器上运行项目提供的备份脚本，备份文件不要放入公开仓库：

```bash
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
snap="/tmp/youxi-$stamp.sqlite"
docker compose exec -T app node scripts/backup.js "$snap" &&
  docker compose cp "app:$snap" "./youxi-$stamp.sqlite" &&
  docker compose exec -T app rm -f "$snap"
```

定期把备份复制到自己的电脑或另一个私人存储位置。云 VM 和免费 DNS 都可能因账户、资源或服务条款变化而不可用。

## 公开前检查

- `.env` 使用强随机 `SESSION_SECRET`，文件权限为 `600`。
- 如果不准备承担模型费用，保持 AI 环境变量为空，并只开放站内固定示例。
- 通过手机网络访问 HTTPS，确认站点不依赖本机 `127.0.0.1`。
- 论坛和剧情内容会公开显示。年龄确认目前是用户自我声明，需由站点运营者处理不当内容和举报。
- 核对 OCI 控制台里的每个资源都属于 Always Free，定期检查账单和资源使用情况。
