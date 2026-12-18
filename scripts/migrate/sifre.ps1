# Veritabani sifresini sorar, .env.migrate dosyasina yazar ve baglantiyi dener. Sifre ekranda gorunmez.
# Kullanim: sifre.ps1 yeni | eski
param([Parameter(Mandatory)][ValidateSet('yeni','eski')][string]$Proje)
$file = Join-Path $PSScriptRoot '..\..\.env.migrate'
$psql = Join-Path $env:USERPROFILE 'tools\pgsql\bin\psql.exe'
if ($Proje -eq 'yeni') { $key='NEW_DB_URL'; $user='postgres.thplpifsswjckrctichj'; $hosts=@('aws-0-eu-central-1') }
else { $key='OLD_DB_URL'; $user='postgres.gocwltgntiiklxwljdin'; $hosts=@('aws-0-ap-northeast-2','aws-1-ap-northeast-2') }
$sec = Read-Host "Sifreyi yapistir (Ctrl+V) ve Enter'a bas. Ekranda yildiz gorunur" -AsSecureString
$plain = (New-Object System.Net.NetworkCredential('', $sec)).Password.Trim()
if (-not $plain) { Write-Host 'Sifre bos geldi, hicbir sey yazilmadi. Tekrar dene.'; exit 1 }
$enc = [uri]::EscapeDataString($plain)
$env:PGCONNECT_TIMEOUT = '15'
foreach ($h in $hosts) {
  $url = "postgresql://${user}:${enc}@$h.pooler.supabase.com:5432/postgres"
  $env:PGPASSWORD = $plain
  $out = & $psql -h "$h.pooler.supabase.com" -p 5432 -U $user -d postgres -w -Atc 'select 1' 2>&1 | Out-String
  $env:PGPASSWORD = $null
  if ($out.Trim() -eq '1') {
    $lines = @(Get-Content $file -Encoding UTF8 | Where-Object { $_ -notmatch "^$key=" }) + "$key=$url"
    [IO.File]::WriteAllLines((Resolve-Path $file).Path, [string[]]$lines)
    Write-Host 'TAMAM: baglanti calisiyor, dosyaya yazildi.' -ForegroundColor Green
    exit 0
  }
  Write-Host "$h : $($out.Trim())"
}
Write-Host 'OLMADI: dosya degismedi. Claude a haber ver.' -ForegroundColor Yellow
exit 1
