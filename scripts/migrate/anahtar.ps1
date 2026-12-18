# Yeni projenin service_role (secret) anahtarini sorar, dener ve .env.migrate dosyasina yazar. Anahtar ekranda gorunmez.
$file = Join-Path $PSScriptRoot '..\..\.env.migrate'
$url = 'https://thplpifsswjckrctichj.supabase.co'
$sec = Read-Host "Anahtari yapistir (Ctrl+V) ve Enter'a bas. Ekranda yildiz gorunur" -AsSecureString
$k = (New-Object System.Net.NetworkCredential('', $sec)).Password.Trim()
if (-not $k) { Write-Host 'Anahtar bos geldi, hicbir sey yazilmadi.'; exit 1 }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
try {
  # Yalniz service_role kullanici listesini okuyabilir: yanlis (anon) anahtar burada elenir.
  $null = Invoke-RestMethod -Uri "$url/auth/v1/admin/users?per_page=1" -Headers @{ apikey = $k; Authorization = "Bearer $k" } -UserAgent 'piinti-migrate'
} catch {
  Write-Host "OLMADI: anahtar kabul edilmedi ($($_.Exception.Message)). Dosya degismedi." -ForegroundColor Yellow
  exit 1
}
$lines = @(Get-Content $file -Encoding UTF8 | Where-Object { $_ -notmatch '^NEW_(URL|KEY)=' }) + "NEW_URL=$url" + "NEW_KEY=$k"
[IO.File]::WriteAllLines((Resolve-Path $file).Path, [string[]]$lines)
Write-Host 'TAMAM: anahtar dogru, dosyaya yazildi.' -ForegroundColor Green
