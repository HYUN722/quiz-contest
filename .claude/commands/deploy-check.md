---
description: 배포 전·마감 전 점검 목록을 실행한다
---

<!-- 작성일: 2026-12-08 02:55 (KST) -->

배포하기 전이나 마감 전에 확인한다. 각 항목은 **실제로 실행해서** 확인하고, 확인하지 못한 것은 확인하지 못했다고 적는다.

## 1. 키가 새지 않는가 (공고 3.2절 3번 — 총점 5점 감점)

```
git grep -nE "sk-or-|service_role|eyJhbGciOi" -- . ":(exclude)docs"
cat .gitignore | grep -n "env"
```

→ 나오면 안 된다. `.env.local` 이 `.gitignore` 에 있어야 한다.

## 2. 표지 (공고 2.6절)

`testid-check` 스킬을 써서 화면마다 점검한다.

## 3. 시각 (설계 3.1)

`contest-starts` 에 `2026-12-15T09:00` 을 넣고 저장한 뒤, DB에 들어간 값이 한국 시각 09:00 에 해당하는지 확인한다. 9시간 어긋나면 채점에서 대회가 열리지 않는다.

## 4. 문서 (공고 3.2절 7번 — 없으면 3점씩 감점)

```
ls docs/PRD.md docs/DESIGN.md docs/PLAN.md docs/TEST-PLAN.md CLAUDE.md README.md
ls .claude/commands .claude/agents .claude/skills
```

## 5. DB 정의 (공고 2.7.2항)

`db/schema.sql` 이 현재 Supabase 상태와 같은지 확인한다. 다르면 Supabase MCP로 현재 테이블·제약·정책을 다시 내보낸다.

## 6. 화면 아래 표기 (공고 3.2절 12번 — 총점 2점 감점)

로그인하지 않은 첫 화면에 `build-sha` 와 `submitter`(`1975 정수현`)가 보이는지 확인한다.

## 7. 마감 직전에만

```
git status                      # 커밋하지 않은 변경이 없어야 함
git tag final
git push origin main --tags
git clone . ../제출용
tar -a -c -f ..\학번_저장소.zip -C ..\제출용 .
tar -tf ..\학번_저장소.zip | Select-String '.git/HEAD'
```

마지막 명령에서 한 줄이 나와야 `.git` 이 들어간 것이다. 아무것도 안 나오면 다시 만든다 (공고 3.2절 15번).

Supabase가 일시정지되지 않았는지도 확인한다. 채점 기간(12/15~12/16)에 멈춰 있으면 앱 점수가 최저점에 가까워진다.
