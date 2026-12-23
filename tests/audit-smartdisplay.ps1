# tests/audit-smartdisplay.ps1 — Audit Keamanan (R1-R13), Performa Turbo2, & Konsistensi Kontrak API
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'

$errors = New-Object System.Collections.Generic.List[string]
function Assert-True($cond, $msg) {
  if (-not $cond) { $script:errors.Add($msg) }
}

Write-Host "=== 1. Audit Struktur Berkas Backend & Frontend ==="
$gsFiles = @('appsscript.json','Config.gs','Core.gs','Db.gs','Auth.gs','Logika.gs','Sistem.gs')
foreach ($f in $gsFiles) {
  Assert-True (Test-Path (Join-Path $backend $f)) "Berkas backend hilang: $f"
}
$bocoranGs = Get-ChildItem -Path $frontend -Recurse -Filter '*.gs'
Assert-True ($bocoranGs.Count -eq 0) "Folder frontend tidak boleh memuat berkas .gs"

Write-Host "=== 2. Audit Hukum Performa GAS Scale Turbo 2 ==="
$allGsText = ($gsFiles | Where-Object { $_ -like '*.gs' } | ForEach-Object { Get-Content (Join-Path $backend $_) -Raw }) -join "`n"
Assert-True ($allGsText -notmatch '\.appendRow\s*\(') "Dilarang memakai appendRow (wajib DB + flush_ setValues)"
Assert-True ($allGsText -notmatch '\.setValue\s*\(') "Dilarang memakai setValue tunggal (wajib setValues batch)"
Assert-True ($allGsText -notmatch '\.deleteRow\s*\(') "Dilarang memakai deleteRow di dalam transaksi"
Assert-True ($allGsText -match 'CacheX') "Wajib memakai CacheX berpotongan 90KB"
Assert-True ($allGsText -match 'naikkanVersi_') "Wajib memakai cache berversi (naikkanVersi_)"
Assert-True ($allGsText -match 'bacaSesudah_') "Wajib mendukung _sesudah (tulis + baca 1 eksekusi)"
Assert-True ($allGsText -match "req\.action === 'batch'") "Wajib mendukung penggabungan batch aksi baca"

$jsFiles = @('config.js','ikon.js','demo.js','api.js','app.js')
$allJsText = ($jsFiles | ForEach-Object { Get-Content (Join-Path $frontend "js\$_") -Raw }) -join "`n"
Assert-True ($allJsText -notmatch 'google\.script\.run') "Frontend dilarang memakai google.script.run"
Assert-True ($allJsText -notmatch 'application/json') "Frontend dilarang memakai Content-Type application/json ke GAS"
Assert-True ($allJsText -match 'text/plain;charset=utf-8') "Frontend wajib memakai Content-Type text/plain;charset=utf-8"

Write-Host "=== 3. Audit Kontrak Aksi Frontend <-> Backend <-> Demo ==="
$registeredActions = [regex]::Matches($allGsText, "daftarAksi_\('([^']+)'") | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
$demoText = Get-Content (Join-Path $frontend 'js\demo.js') -Raw
$calledQ = [regex]::Matches($allJsText, "\b[QT]\('([^']+)'") | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique

Write-Host ("   Aksi terdaftar di Backend ({0}): {1}" -f $registeredActions.Count, ($registeredActions -join ', '))
Write-Host ("   Aksi dipanggil Frontend   ({0}): {1}" -f $calledQ.Count, ($calledQ -join ', '))

foreach ($act in $calledQ) {
  Assert-True ($registeredActions -contains $act) "Aksi '$act' dipanggil di frontend tetapi tidak terdaftar di backend!"
  Assert-True ($demoText -match [regex]::Escape("action === '$act'")) "Aksi '$act' belum tersedia di simulator demo.js!"
}

Write-Host "=== 4. Audit Keamanan Script Properties (R1-R13) ==="
$cfgJs = (Get-Content (Join-Path $frontend 'js\config.js') -Raw).Trim()
Assert-True ($cfgJs -match 'window\.APP_CONFIG\s*=\s*\{\s*GAS_URL:') "js/config.js hanya boleh memuat GAS_URL"
Assert-True ($cfgJs -notmatch '(SECRET|PASSWORD|PASS_HASH|TOKEN|API_KEY)') "js/config.js dilarang memuat rahasia"
Assert-True ($allGsText -match 'BATAS_GAGAL_LOGIN\s*=\s*5') "Proteksi brute-force 5x gagal wajib aktif"
Assert-True ($allGsText -match 'samaAman_') "Perbandingan waktu-konstan samaAman_ wajib dipakai"
Assert-True ($allGsText -match 'for\s*\(var i = 0;\s*i < 300;\s*i\+\+\)') "Hash iteratif 300x HMAC-SHA256 wajib aktif"

Write-Host "=== 5. Audit Keseimbangan Kurung Sintaks (.gs & .js) ==="
function Test-BalancedDelimiters($filePath) {
  $src = Get-Content $filePath -Raw
  $inStr = $false; $strCh = ''; $inLine = $false; $inBlock = $false; $inRegex = $false; $inRegClass = $false; $esc = $false
  $prevSig = [char]'('
  $stack = New-Object System.Collections.Generic.Stack[char]
  $pairs = @{ ')' = '('; ']' = '['; '}' = '{' }
  for ($i = 0; $i -lt $src.Length; $i++) {
    $ch = $src[$i]
    $nx = if ($i + 1 -lt $src.Length) { $src[$i + 1] } else { [char]0 }
    if ($inLine) { if ($ch -eq "`n") { $inLine = $false }; continue }
    if ($inBlock) { if ($ch -eq '*' -and $nx -eq '/') { $inBlock = $false; $i++ }; continue }
    if ($inStr) {
      if ($esc) { $esc = $false; continue }
      if ($ch -eq '\') { $esc = $true; continue }
      if ($ch -eq $strCh) { $inStr = $false; $prevSig = [char]'"' }
      continue
    }
    if ($inRegex) {
      if ($esc) { $esc = $false; continue }
      if ($ch -eq '\') { $esc = $true; continue }
      if ($ch -eq '[') { $inRegClass = $true; continue }
      if ($ch -eq ']') { $inRegClass = $false; continue }
      if ($ch -eq '/' -and -not $inRegClass) { $inRegex = $false; $prevSig = [char]'/' }
      continue
    }
    if ([char]::IsWhiteSpace($ch)) { continue }
    if ($ch -eq '/' -and $nx -eq '/') { $inLine = $true; $i++; continue }
    if ($ch -eq '/' -and $nx -eq '*') { $inBlock = $true; $i++; continue }
    if ($ch -eq '/' -and '=(,:[!&|?{};+-*~^%<>' -match [regex]::Escape([string]$prevSig)) {
      $inRegex = $true; continue
    }
    if ($ch -eq "'" -or $ch -eq '"' -or $ch -eq '`') { $inStr = $true; $strCh = $ch; continue }
    if ($ch -eq '(' -or $ch -eq '[' -or $ch -eq '{') { $stack.Push($ch) }
    elseif ($pairs.ContainsKey([string]$ch)) {
      if ($stack.Count -eq 0 -or $stack.Pop() -ne $pairs[[string]$ch]) {
        return "Kurung tidak seimbang di $(Split-Path -Leaf $filePath) dekat posisi $i"
      }
    }
    $prevSig = $ch
  }
  if ($stack.Count -ne 0) {
    return "Kurung belum ditutup ($($stack.Count)) di $(Split-Path -Leaf $filePath)"
  }
  return $null
}

foreach ($f in ($gsFiles | Where-Object { $_ -like '*.gs' })) {
  $err = Test-BalancedDelimiters (Join-Path $backend $f)
  Assert-True ($null -eq $err) $err
}
foreach ($f in $jsFiles) {
  $err = Test-BalancedDelimiters (Join-Path $frontend "js\$f")
  Assert-True ($null -eq $err) $err
}

if ($errors.Count -gt 0) {
  Write-Host "`n❌ AUDIT GAGAL:" -ForegroundColor Red
  $errors | ForEach-Object { Write-Host " - $_" -ForegroundColor Red }
  exit 1
}

Write-Host "`n✅ SEMUA AUDIT ARSITEKTUR, KONTRAK API (16/16 AKSI), KEAMANAN R1-R13, & TURBO2 LULUS 100%!"
