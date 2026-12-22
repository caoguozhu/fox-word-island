# 生成单词书包的签名钥匙。双击根目录的“制作签名钥匙.bat”运行，只需要做一次。
# 钥匙只存在这台电脑的“文档\单词书包钥匙”里，并复制到剪贴板，由你粘贴到 GitHub 的加密设置里。
param([string]$OutDir = '', [switch]$Test)
$ErrorActionPreference = 'Stop'
try {
  if (-not $OutDir) { $OutDir = Join-Path ([Environment]::GetFolderPath('MyDocuments')) '单词书包钥匙' }
  $file = Join-Path $OutDir '钥匙-不要发给别人.txt'
  if (Test-Path $file) {
    Write-Host '这台电脑上已经有钥匙了，直接用原来的，不会重新生成。'
  } else {
    New-Item -ItemType Directory -Force $OutDir | Out-Null
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pass = -join ($bytes | ForEach-Object { $_.ToString('x2') })
    $rsa = New-Object Security.Cryptography.RSACng 3072
    $req = New-Object Security.Cryptography.X509Certificates.CertificateRequest 'CN=Danci Shubao', $rsa, ([Security.Cryptography.HashAlgorithmName]::SHA256), ([Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $cert = $req.CreateSelfSigned([DateTimeOffset]::Now.AddDays(-1), [DateTimeOffset]::Now.AddYears(40))
    $pfx = $cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $pass)
    [IO.File]::WriteAllText($file, $pass + ':' + [Convert]::ToBase64String($pfx))
    Write-Host '钥匙做好了。'
  }
  Write-Host ('存放位置：' + $file)
  if ($Test) { exit 0 }
  Set-Clipboard -Value ([IO.File]::ReadAllText($file))
  Write-Host ''
  Write-Host '钥匙已经复制好。接下来浏览器会打开 GitHub 的加密设置页：'
  Write-Host '  1. Name 填：SIGNING_KEY'
  Write-Host '  2. 点一下 Secret 大框，按 Ctrl+V 粘贴'
  Write-Host '  3. 点绿色的 Add secret'
  Write-Host ''
  Write-Host '请把上面那个文件再拷一份到 U 盘。丢了它，以后就不能升级应用。不要发给任何人，也不要发到聊天里。'
  Start-Process 'https://github.com/caoguozhu/fox-word-island/settings/secrets/actions/new'
} catch {
  Write-Host ('没有做成：' + $_.Exception.Message)
  Write-Host '请把这个窗口截图发给 AI。'
  exit 1
}
