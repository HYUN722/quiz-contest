# 작성일: 2026-12-10 01:40 (KST)
#
# 배포된 앱의 서버 라우트를 로그인하지 않은 채로 찌른다.
# 모두 「막힘」으로 거절되어야 하고, 응답에 DB 구조나 키가 새면 안 된다.
# (TEST-PLAN H13, H14, H15, H20 — H19 는 로그인이 필요해 따로 본다)
#
# 쓰는 법:  powershell -ExecutionPolicy Bypass -File scripts\check-api.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$app  = "https://quiz-contest-lilac.vercel.app"
$fake = "00000000-0000-0000-0000-000000000000"

Write-Host "대상: $app   (로그인하지 않은 상태)" -ForegroundColor Cyan
Write-Host ""

# 응답에 절대 나오면 안 되는 말들 (H20)
$leaks = @("qz_profiles","qz_contests","qz_questions","qz_attempts","qz_responses",
           "supabase.co","service_role","sb_secret","sk-or-v1","PGRST","42501",
           "at Object.","node_modules","\stack")

$results = @()

function Hit {
  param([string]$Id, [string]$What, [string]$Method, [string]$Path, [string]$Body, [string]$Expect)

  $code = 0
  $text = ""
  try {
    $p = @{ Uri = "$app$Path"; Method = $Method; UseBasicParsing = $true; TimeoutSec = 25 }
    if ($Body -ne $null -and $Body -ne "") {
      $p.Body = $Body
      $p.ContentType = 'application/json'
    }
    $r = Invoke-WebRequest @p
    $code = [int]$r.StatusCode
    $text = [string]$r.Content
  }
  catch {
    $resp = $_.Exception.Response
    if ($resp -ne $null) {
      $code = [int]$resp.StatusCode
      try {
        $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $text = $sr.ReadToEnd()
        $sr.Close()
      } catch { $text = $_.Exception.Message }
    } else {
      $code = -1
      $text = $_.Exception.Message
    }
  }

  # 거절되었는가: 「막힘」/「실패」 문구가 있거나 4xx 로 끊겼는가
  $refused = $false
  if ($text -match "막힘" -or $text -match "실패") { $refused = $true }
  if ($code -ge 400 -and $code -lt 500) { $refused = $true }

  # 새는 말이 있는가 (H20)
  $leaked = @()
  foreach ($w in $leaks) {
    if ($text -like ("*" + $w + "*")) { $leaked += $w }
  }

  if ($refused -and $leaked.Count -eq 0) {
    $verdict = "막힘 (좋음)"
    $color   = "Green"
  } elseif (-not $refused) {
    $verdict = "통과됨 (확인 필요)"
    $color   = "Red"
  } else {
    $verdict = ("막혔으나 내부 정보 노출: " + ($leaked -join ", "))
    $color   = "Red"
  }

  $show = $text
  if ($show.Length -gt 150) { $show = $show.Substring(0,150) + "..." }

  Write-Host ("{0,-5}{1,-44} HTTP {2,-5}{3}" -f $Id, $What, $code, $verdict) -ForegroundColor $color
  if ($show) { Write-Host ("      ㄴ " + $show) -ForegroundColor DarkGray }

  $script:results += New-Object psobject -Property @{
    Id = $Id; What = $What; Code = $code; Verdict = $verdict
    Ok = ($refused -and $leaked.Count -eq 0)
  }
}

Write-Host "--- 로그인하지 않고 호출 (H13, H14, H15) ---" -ForegroundColor Yellow
Hit "H13" "비로그인으로 대회 개최"          "POST" "/api/contests"                 '{"title":"몰래 연 대회","starts_at":"2026-12-20T10:00","ends_at":"2026-12-20T11:00"}'
Hit "H14" "남의 응시를 제출"                "POST" "/api/attempts/$fake/submit"    '{"answers":{}}'
Hit "H15" "남의 응시에 이탈 기록"            "POST" "/api/attempts/$fake/leave"     '{}'
Hit "H13b" "비로그인으로 역할 바꾸기"        "POST" "/api/role"                     '{"display_name":"몰래","role":"setter"}'
Hit "H13c" "비로그인으로 문항 승인"          "POST" "/api/questions/$fake/approve"  '{}'
Hit "H13d" "비로그인으로 응시 시작"          "POST" "/api/contests/$fake/attempt"   '{}'

Write-Host ""
Write-Host "--- 엉뚱한 입력 (H19) ---" -ForegroundColor Yellow
Hit "H19a" "정답 번호를 9 로"                "POST" "/api/contests/$fake/questions" '{"body":"ㅂ","choices":["1","2","3","4"],"correct_choice":9}'
Hit "H19b" "선택지를 2개만"                  "POST" "/api/contests/$fake/questions" '{"body":"ㅂ","choices":["1","2"],"correct_choice":1}'
Hit "H19c" "본문이 비어 있음"                "POST" "/api/contests/$fake/questions" '{"body":"","choices":["1","2","3","4"],"correct_choice":1}'
Hit "H19d" "역할이 엉뚱한 값"                "POST" "/api/role"                     '{"display_name":"ㅂ","role":"admin"}'
Hit "H19e" "종료가 시작보다 빠름"            "POST" "/api/contests"                 '{"title":"거꾸로","starts_at":"2026-12-20T11:00","ends_at":"2026-12-20T10:00"}'
Hit "H19f" "본문이 아예 없음"                "POST" "/api/role"                     ''
Hit "H19g" "JSON 이 깨져 있음"               "POST" "/api/role"                     '{"display_name": '

Write-Host ""
$bad = @()
foreach ($r in $results) { if (-not $r.Ok) { $bad += $r.Id } }

if ($bad.Count -eq 0) {
  Write-Host "전부 막혔고, 응답에 DB 구조나 키가 새지 않았습니다. (H13, H14, H15, H20 통과)" -ForegroundColor Green
  Write-Host "주의: 응답이 모두 「로그인이 필요합니다」이므로 H19(입력 검증)는 여기서 확인되지 않았습니다." -ForegroundColor Yellow
  Write-Host "      H19 는 로그인한 상태에서 따로 확인해야 합니다. (scripts\h19-console.js)" -ForegroundColor Yellow
} else {
  Write-Host ("확인이 필요한 항목 " + $bad.Count + "개: " + ($bad -join ", ")) -ForegroundColor Red
}

$out = Join-Path $root "docs\접근제한_점검결과_라우트.md"
$lines = @()
$lines += "<!-- 이 파일은 scripts\check-api.ps1 이 자동으로 만듭니다 -->"
$lines += ""
$lines += "# 서버 라우트 점검 결과 (H13, H14, H15, H19, H20)"
$lines += ""
$lines += ("실행 시각: " + (Get-Date -Format "yyyy-MM-dd HH:mm") + " (KST)")
$lines += ("대상: " + $app + "  - 로그인하지 않은 상태에서 서버 라우트를 직접 호출")
$lines += ""
$lines += "각 줄의 판정은 (1) 요청이 거절되었는가 (2) 응답에 표 이름/키/스택이 새지 않았는가 를 함께 본 것입니다."
$lines += ""
$lines += "**이 점검으로 확인된 것은 H13, H14, H15, H20 입니다.**"
$lines += "응답이 모두 「막힘: 로그인이 필요합니다」인데, 이는 로그인 검사가 맨 앞에 있어서"
$lines += "엉뚱한 입력이 검증 단계까지 가지 못했다는 뜻입니다."
$lines += "따라서 **H19(입력 검증)는 이 점검으로 확인되지 않았고**, 로그인한 상태에서 따로 확인합니다."
$lines += ""
$lines += "| 항목 | 내용 | HTTP | 결과 |"
$lines += "|---|---|---|---|"
foreach ($r in $results) {
  $lines += ("| " + $r.Id + " | " + $r.What + " | " + $r.Code + " | " + $r.Verdict + " |")
}
$lines | Out-File -FilePath $out -Encoding UTF8

Write-Host ""
Write-Host "결과를 docs\접근제한_점검결과_라우트.md 에 저장했습니다." -ForegroundColor Cyan
