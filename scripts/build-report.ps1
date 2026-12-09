# 작성일: 2026-12-10 03:55 (KST)
#
# report\보고서.md 를 PDF 로 만든다.
# 쓰는 법:  powershell -ExecutionPolicy Bypass -File scripts\build-report.ps1
#
# pandoc 과 xelatex 이 필요하다. 윈도에 없으면 클로드에게 만들어 달라고 하면 된다.

$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
pandoc "report\보고서.md" -o "report\2601975_보고서.pdf" `
  --pdf-engine=xelatex --resource-path=report `
  -V mainfont="Noto Serif CJK KR" -V sansfont="Noto Sans CJK KR" `
  -V monofont="Noto Sans Mono CJK KR" `
  -V geometry:margin=22mm -V fontsize=10pt `
  --toc --toc-depth=2 -V colorlinks=true -V linkcolor=black -V toccolor=black `
  -V "header-includes=\renewcommand{\figurename}{그림}"
Pop-Location
