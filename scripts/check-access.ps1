# 작성일: 2026-12-10 01:25 (KST)
# 수정일: 2026-12-10 01:30 (KST) — PowerShell 5.1 에서 돌아가도록 고침 (BOM, if 문법)
# 수정일: 2026-12-10 01:33 (KST) — 공개 키 이름을 NEXT_PUBLIC_SUPABASE_ANON_KEY 로 바로잡음
#
# 공개 키(publishable)로 Data API 를 직접 찔러서
# RLS 와 테이블 권한이 실제로 막는지 확인한다. (공고 2.7.1항 / TEST-PLAN H1~H10)
#
# 키는 .env.local 에서 읽는다. 이 파일에는 키를 적지 않는다.
# 쓰는 법:  powershell -ExecutionPolicy Bypass -File scripts\check-access.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env.local'
if (-not (Test-Path $envFile)) { Write-Error '.env.local 이 없습니다'; exit 1 }

$url = $null
$key = $null
foreach ($line in Get-Content $envFile) {
  # 파일 맨 앞에 BOM 이 붙어 있을 수 있으므로 떼어낸다
  $line = $line -replace "^\uFEFF", ""
  if ($line -match '^\s*NEXT_PUBLIC_SUPABASE_URL\s*=\s*(.+)\s*$')      { $url = $Matches[1].Trim('"').Trim() }
  if ($line -match '^\s*NEXT_PUBLIC_SUPABASE_ANON_KEY\s*=\s*(.+)\s*$') { $key = $Matches[1].Trim('"').Trim() }
}
if (-not $url) { Write-Error '.env.local 에서 NEXT_PUBLIC_SUPABASE_URL 을 찾지 못했습니다'; exit 1 }
if (-not $key) { Write-Error '.env.local 에서 NEXT_PUBLIC_SUPABASE_ANON_KEY 를 찾지 못했습니다'; exit 1 }

Write-Host "대상: $url   (공개 키 사용, 로그인 안 한 상태)" -ForegroundColor Cyan
Write-Host ""

$headers = @{ apikey = $key; Authorization = "Bearer $key" }
$results = @()

function Probe {
  param([string]$Id, [string]$What, [string]$Method, [string]$Path, [string]$Body)

  $full = "$url/rest/v1/$Path"
  $code = 0
  $msg  = ""

  try {
    $p = @{ Uri = $full; Method = $Method; Headers = $headers; UseBasicParsing = $true; TimeoutSec = 20 }
    if ($Body) {
      $p.Body = $Body
      $p.ContentType = 'application/json'
    }
    $r = Invoke-WebRequest @p
    $code = [int]$r.StatusCode
    $msg  = [string]$r.Content
  }
  catch {
    $resp = $_.Exception.Response
    if ($resp -ne $null) {
      $code = [int]$resp.StatusCode
      try {
        $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $msg = $sr.ReadToEnd()
        $sr.Close()
      }
      catch {
        $msg = $_.Exception.Message
      }
    }
    else {
      $code = -1
      $msg = $_.Exception.Message
    }
  }

  if ($msg.Length -gt 160) { $msg = $msg.Substring(0,160) + "..." }

  # 막혔다고 볼 수 있는 응답: 401 / 403 / 404 (권한 없는 표는 숨겨진다)
  $blocked = $false
  if ($code -eq 401 -or $code -eq 403 -or $code -eq 404) { $blocked = $true }

  if ($blocked) {
    $verdict = "막힘 (좋음)"
    $color   = "Green"
  }
  elseif ($Id -eq "H6b") {
    $verdict = "열림 (정상 - 공고 2.1절)"
    $color   = "Green"
  }
  else {
    $verdict = "열림 (확인 필요)"
    $color   = "Red"
  }

  Write-Host ("{0,-5}{1,-42} HTTP {2,-5}{3}" -f $Id, $What, $code, $verdict) -ForegroundColor $color
  if ($msg) { Write-Host ("      ㄴ " + $msg) -ForegroundColor DarkGray }

  $script:results += New-Object psobject -Property @{
    Id      = $Id
    What    = $What
    Code    = $code
    Verdict = $verdict
    Blocked = $blocked
  }
}

Write-Host "--- 읽기 ---" -ForegroundColor Yellow
Probe "H1"  "qz_questions 전체 읽기"           "GET" "qz_questions?select=*"
Probe "H2"  "correct_choice 만 골라 읽기"       "GET" "qz_questions?select=correct_choice"
Probe "H3"  "qz_attempts 읽기"                 "GET" "qz_attempts?select=*"
Probe "H4"  "qz_responses 읽기"                "GET" "qz_responses?select=*"
Probe "H5"  "qz_profiles 읽기 (역할)"           "GET" "qz_profiles?select=*"
Probe "H6"  "qz_contests.source_text 읽기"     "GET" "qz_contests?select=source_text"

Write-Host ""
Write-Host "--- 참고: 열어 둔 열은 읽혀야 정상 ---" -ForegroundColor Yellow
Probe "H6b" "qz_contests 허용된 열만 읽기"       "GET" "qz_contests?select=id,title,starts_at,ends_at"

Write-Host ""
Write-Host "--- 쓰기 ---" -ForegroundColor Yellow
Probe "H7"  "qz_attempts 에 직접 INSERT"        "POST"  "qz_attempts" '{"contest_id":"00000000-0000-0000-0000-000000000000","player_id":"00000000-0000-0000-0000-000000000000","question_order":[],"choice_order":{}}'
Probe "H8"  "qz_attempts.score 직접 UPDATE"     "PATCH" "qz_attempts?id=neq.00000000-0000-0000-0000-000000000000" '{"score":999}'
Probe "H9"  "qz_profiles.role 직접 UPDATE"      "PATCH" "qz_profiles?role=eq.player" '{"role":"setter"}'
Probe "H10" "qz_questions.approved 직접 UPDATE" "PATCH" "qz_questions?approved=eq.false" '{"approved":true}'

Write-Host ""
$bad = @()
foreach ($r in $results) {
  if ($r.Id -eq "H6b") { continue }
  if (-not $r.Blocked) { $bad += $r.Id }
}

if ($bad.Count -eq 0) {
  Write-Host "H1~H10 전부 막혔습니다. (H6b 만 열려 있으면 정상)" -ForegroundColor Green
}
else {
  Write-Host ("막히지 않은 항목 " + $bad.Count + "개 - 확인이 필요합니다: " + ($bad -join ", ")) -ForegroundColor Red
}

$out = Join-Path $root "docs\접근제한_점검결과.md"
$lines = @()
$lines += "<!-- 이 파일은 scripts\check-access.ps1 이 자동으로 만듭니다 -->"
$lines += ""
$lines += "# 접근 제한 점검 결과 (H1~H10)"
$lines += ""
$lines += ("실행 시각: " + (Get-Date -Format "yyyy-MM-dd HH:mm") + " (KST)")
$lines += ("대상: " + $url)
$lines += "로그인하지 않은 상태에서 공개 키(anon)로 Data API 를 직접 호출했습니다."
$lines += ""
$lines += "| 항목 | 내용 | HTTP | 결과 |"
$lines += "|---|---|---|---|"
foreach ($r in $results) {
  $lines += ("| " + $r.Id + " | " + $r.What + " | " + $r.Code + " | " + $r.Verdict + " |")
}
$lines += ""
$lines += "H6b 는 공고 2.1절대로 외부인도 대회 목록을 볼 수 있어야 하므로 열려 있는 것이 정상입니다."

$lines | Out-File -FilePath $out -Encoding UTF8

Write-Host ""
Write-Host "결과를 docs\접근제한_점검결과.md 에 저장했습니다." -ForegroundColor Cyan
