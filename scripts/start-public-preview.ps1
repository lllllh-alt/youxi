param([int]$Port = 3000)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$node = (Get-Command node -ErrorAction Stop).Source
$tunnel = Join-Path $root '.tools/cloudflared.exe'
if (!(Test-Path -LiteralPath $tunnel)) { throw 'Missing .tools/cloudflared.exe; download it from the official Cloudflare release.' }
if ($Port -lt 1 -or $Port -gt 65535) { throw 'Port must be between 1 and 65535.' }
$names = @('NODE_ENV','HOST','PORT','TRUST_CADDY','SESSION_SECRET')
$previous = @{}
foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
$app = $null
try {
    $env:NODE_ENV = 'production'
    $env:HOST = '127.0.0.1'
    $env:PORT = "$Port"
    $env:TRUST_CADDY = '0'
    $secretPath = Join-Path $root '.tools/preview-secret.txt'
    if (!(Test-Path -LiteralPath $secretPath)) {
        $secret = & $node --input-type=module -e "import {randomBytes} from 'node:crypto'; process.stdout.write(randomBytes(32).toString('hex'));"
        Set-Content -LiteralPath $secretPath -Value $secret -NoNewline
    }
    $env:SESSION_SECRET = (Get-Content -LiteralPath $secretPath -Raw).Trim()
    if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { throw "Port $Port is already in use. Choose another port." }
    $app = Start-Process -FilePath $node -ArgumentList @('--env-file-if-exists=.env','server/index.js') -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput '.tools/preview-app.log' -RedirectStandardError '.tools/preview-app-error.log'
    $ready = $false
    for ($i = 0; $i -lt 20; $i++) {
        if ($app.HasExited) { throw 'The app stopped. Check .tools/preview-app-error.log.' }
        try {
            $health = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/healthz" -TimeoutSec 1
            if ($health.status -eq 'ok') { $ready = $true; break }
        } catch { }
        Start-Sleep -Milliseconds 250
    }
    if (!$ready) { throw 'The app did not become ready.' }
    Write-Host 'Share the HTTPS URL below. Keep this terminal and computer running. Ctrl+C stops the preview.'
    & $tunnel tunnel --url "http://127.0.0.1:$Port" --protocol http2 --no-autoupdate
} finally {
    if ($app -and !$app.HasExited) { Stop-Process -Id $app.Id }
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
}
