<!-- 작성일: 2026-12-08 02:25 (KST) -->

# 설계 — 공정한 온라인 퀴즈 대회 웹 앱

기준: `docs/PRD.md`, `docs/기말_과제_공고_261204.pdf`

## 1. 접근 제한의 큰 그림

### 1.1 고른 방식과 까닭

공고 2.7.1항은 세 갈래를 준다. **두 가지를 함께 쓴다.**

| 방식 | 내용 |
|---|---|
| 강의 7장 | 서버 코드가 로그인한 사용자의 데이터만 선별해 브라우저로 보낸다 |
| 강의 8장 | Supabase 로그인과 RLS |
| **함께 씀** | **이것을 고름** |

까닭은 공고 4.1절 3번이다. 제출물에 **Supabase 주소와 publishable 키**가 들어가므로, 채점자는 앱을 거치지 않고 그 키로 Data API를 직접 호출할 수 있다. 서버 코드만으로 막으면, 서버 코드를 지나지 않는 이 경로가 그대로 열린다.

그래서 두 겹으로 둔다.

```
브라우저 ──(publishable 키)──▶ Supabase Data API
                                    │
                            [1겹] 테이블 권한 + RLS  ← 거의 전부 거부
                                    
브라우저 ──▶ Next.js 서버 라우트 ──(secret 키)──▶ Postgres
                 │
         [2겹] 역할·시각·소유자 검사
```

### 1.2 1겹 — 테이블 권한과 RLS (기본은 거부)

Supabase 프로젝트를 만들 때 **「Grant API access to new tables automatically」를 끄고 「Enable RLS on new tables automatically」를 켰다.** 그래서 새 `qz_` 테이블은 기본적으로 외부에서 읽을 수 없다.

그 위에 **딱 하나만** 연다.

| 역할 | 테이블 | 권한 |
|---|---|---|
| `anon`, `authenticated` | `qz_contests` | `SELECT (id, title, starts_at, ends_at)` |
| `anon`, `authenticated` | 그 밖의 모든 `qz_` 테이블 | **없음** |

- 대회 목록과 대회 화면은 외부인도 봐야 하므로(공고 2.1절) 이것만 연다
- `qz_contests.source_text`(대회의 자료)는 **열 권한에서 뺀다**
- `qz_contests.setter_id` 도 **뺀다**(2026-12-10) — 브라우저가 DB를 직접 읽지 않으므로 대회를 연 사람의 고유 번호를 공개할 까닭이 없다
- `qz_questions` 는 통째로 닫는다. 따라서 **`correct_choice` 는 어떤 경로로도 Data API로 새어 나가지 않는다**
- `qz_attempts`, `qz_responses`, `qz_profiles` 도 닫는다. 남의 답안·점수·이메일을 직접 읽을 수 없다

RLS 정책은 **권한이 열린 뒤에도 행 단위로 한 번 더** 거르는 안전망으로 둔다. 권한과 정책이 둘 다 있어야 공고 3.3절 4번의 「RLS 정책과 테이블 권한」 확인에 답할 수 있다.

### 1.3 2겹 — 서버 라우트

읽기는 Server Component에서, 쓰기는 Route Handler에서 **secret 키**로 처리한다. 모든 라우트는 들어오자마자 다음을 검사한다.

1. 로그인했는가 (세션의 `user_id`)
2. 그 동작을 할 수 있는 역할인가 (`setter` / `player`)
3. 그 자원의 주인인가 (자기 대회인가, 자기 응시인가)
4. 지금이 그 동작을 해도 되는 시각인가 (**DB의 `now()` 기준**)

하나라도 어긋나면 `result`에 「막힘」을 돌려주고 아무것도 바꾸지 않는다.

> ⚠️ secret 키는 RLS를 지나친다. 그러므로 **서버 라우트에서는 RLS가 지켜 주지 않는다.** 위 네 가지 검사를 빠뜨리면 그대로 구멍이 된다. 이 점을 리뷰어 에이전트의 점검 항목에 넣는다.

## 2. DB 설계

### 2.1 테이블

공고 2.7.3항의 이름은 그대로 쓰고, 필요한 열을 더했다. 더한 열은 ✚ 로 표시한다.

#### `qz_profiles`

| 열 | 타입 | 설명 |
|---|---|---|
| `user_id` | `uuid` PK | `auth.users(id)` 참조 |
| `display_name` | `text` | 순위표에 보이는 이름 |
| `role` | `text` | `setter` 또는 `player`. 한 번 정하면 못 바꿈 |
| ✚ `created_at` | `timestamptz` | |

#### `qz_contests`

| 열 | 타입 | 설명 |
|---|---|---|
| `id` | `uuid` PK | |
| `setter_id` | `uuid` | `qz_profiles(user_id)` 참조 |
| `title` | `text` | |
| `starts_at` | `timestamptz` | |
| `ends_at` | `timestamptz` | |
| ✚ `source_text` | `text` | 출제자가 붙여 넣은 대회의 자료 (공고 2.5절 4번) |
| ✚ `created_at` | `timestamptz` | |

제약: `ends_at >= starts_at + 6분` 이고 `ends_at <= starts_at + 24시간` (공고 2.2절 3번)

#### `qz_questions`

| 열 | 타입 | 설명 |
|---|---|---|
| `id` | `uuid` PK | |
| `contest_id` | `uuid` | |
| `body` | `text` | 본문 |
| `choices` | `text[]` | 선택지 4개 (**섞기 전 순서**) |
| `correct_choice` | `int` | 1~4 (**섞기 전 순서의 번호**) |
| `approved` | `boolean` | 기본 `false` (저장하면 초안) |
| ✚ `criterion` | `text` | 판단 기준 (`question-criterion`) |
| ✚ `evidence` | `text` | 근거 문장 (`question-evidence`) |
| ✚ `evidence_source` | `text` | 근거의 출처 (`question-evidence-source`) |
| ✚ `origin` | `text` | `manual` 또는 `ai` (AI 초안 코드가 돌았다는 기록) |
| ✚ `created_at` | `timestamptz` | |

제약: `choices` 길이 4, `correct_choice` 는 1~4

#### `qz_attempts`

| 열 | 타입 | 설명 |
|---|---|---|
| `id` | `uuid` PK | |
| `contest_id` | `uuid` | |
| `player_id` | `uuid` | |
| `started_at` | `timestamptz` | **서버 시각** |
| `submitted_at` | `timestamptz` | 제출 전에는 `null` |
| `score` | `int` | 제출 전에는 `null` |
| ✚ `late` | `boolean` | 지각 제출 여부 |
| ✚ `leave_count` | `int` | 응시 화면을 벗어난 횟수 |
| ✚ `question_order` | `uuid[]` | 이 응시에서 문항을 보여 줄 순서 |
| ✚ `choice_order` | `jsonb` | 문항마다 선택지를 보여 줄 순서. 예: `{"<question_id>": [3,1,4,2]}` |

제약: **`unique (contest_id, player_id)`** ← 한 대회에 한 번만 응시 (공고 2.2절 4번). 이것을 DB 제약으로 두어야 서버 코드에 구멍이 나도 두 번째 응시가 만들어지지 않는다.

#### `qz_responses`

| 열 | 타입 | 설명 |
|---|---|---|
| `attempt_id` | `uuid` | |
| `question_id` | `uuid` | |
| `choice` | `int` | 고른 선택지 번호 1~4 (**섞기 전 순서의 번호**) |

제약: `primary key (attempt_id, question_id)`

### 2.2 테이블 사이의 관계

```
auth.users ─1:1─ qz_profiles
                      │
          setter_id   │   player_id
          ┌───────────┴───────────┐
          ▼                       ▼
    qz_contests ─1:N─ qz_questions
          │                       │
          └──1:N── qz_attempts ───┘
                        │
                      1:N
                        ▼
                  qz_responses
```

### 2.3 섞기를 DB에 저장하는 까닭

공고 2.2절 4번은 **새로 고치거나 다시 들어와도 같은 응시를 이어 풀게** 하라고 한다. 섞기를 화면에서 그때그때 만들면 새로 고칠 때마다 순서가 바뀌어 이 규칙을 어긴다.

그래서 **응시를 시작하는 순간 서버가 순서를 정해 `question_order`·`choice_order` 에 저장**하고, 그 뒤로는 저장된 순서대로만 보여 준다.

제출할 때는 화면에서 고른 번호를 **섞기 전 번호로 되돌려** `qz_responses.choice` 에 넣는다.

```
화면 2번째 선택지를 골랐다
  → choice_order[question_id] = [3,1,4,2]
  → 그 자리의 원래 번호는 1
  → qz_responses.choice = 1
```

### 2.4 정답 공개 시각

```
정답 공개 시각 = qz_contests.ends_at + 5분
```

공고 2.3절 1번. 제한 시간이 5분이므로 종료 시각 직전에 시작한 응시가 끝날 때까지 정답이 가려진다.

## 3. 시각 다루기

**모든 판정은 DB의 `now()`** 로 한다. 브라우저 시계는 사용자가 바꿀 수 있으므로 믿지 않는다.

- 응시 시작 가능 여부 → `now() between starts_at and ends_at`
- 지각 여부 → `now() > started_at + 5분`
- 정답 공개 여부 → `now() >= ends_at + 5분`

브라우저의 남은 시간 표시는 **보여 주기용**일 뿐이고, 점수를 가르는 것은 서버 시각이다.

### 3.1 입력 시각을 한국 시각으로 읽기

채점 프로그램은 `contest-starts`·`contest-ends` 에 한국 시각을 넣는다 (공고 2.6.10항).

- `datetime-local` 칸이면 `2026-12-15T09:00`
- 글 칸이면 `2026-12-15T09:00:00+09:00`

Vercel 서버는 UTC로 돌기 때문에, `datetime-local` 값을 그냥 `new Date()` 에 넣으면 **UTC로 읽혀 9시간이 어긋난다.** 그래서 시간대 표시가 없는 값은 **`+09:00` 을 붙여서** 해석한다.

```
"2026-12-15T09:00"        → "2026-12-15T09:00:00+09:00" 로 보정
"2026-12-15T09:00:00+09:00" → 그대로 사용
```

→ 이 변환 함수 하나를 `lib/time.ts` 에 두고 두 칸 모두 여기를 지나게 한다. **시험 계획에서 반드시 확인할 항목이다.**

## 4. 화면 구조

```
/                       첫 화면
                        · 로그인 칸 (login-email / login-password / login-submit / login-github)
                        · 대회 목록 (시작 전·진행 중·끝난 대회 전부, 쪽 나누기 없음)
                        ·   대회마다 contest-link
                        · 출제자면 대회 개최 칸 (contest-title / starts / ends / save)
                        · 화면 아래 build-sha · submitter   ← 로그인 안 해도 보임

/contests/[id]          대회 화면
                        · 시작·종료 시각
                        · [출제자·자기 대회] source-text / source-save / ai-draft
                        · [출제자·자기 대회] 문항 넣기 칸 + 초안 목록(카드마다 question-approve)
                        · [응시자] start-attempt 또는 이어 풀기 링크
                        · my-answers-link, leaderboard-link
                        · [출제자] 응시 목록 링크 「응시 목록」

/contests/[id]/attempt  응시 화면
                        · attempt-question × N (한 화면에 전부)
                        ·   각 안에 answer-choice × 4
                        · 남은 시간, 내 이탈 횟수 안내
                        · submit-answers, result

/contests/[id]/mine     내 답안
                        · my-answers > my-score, my-answer-row × N
                        ·   my-choice, (정답 공개 뒤에만) correct-choice

/contests/[id]/board    순위표  ← 외부인도 볼 수 있음
                        · leaderboard-row × N > rank / name / score / elapsed

/contests/[id]/attempts 응시 목록 (출제자 전용)
                        · 응시마다 leave-count

/login                  로그인 전용 화면 (첫 화면에도 있지만 공고가 허용한 경로)
/role                   첫 로그인 뒤 역할 선택 화면
```

## 5. 서버 라우트

| 메서드 | 경로 | 하는 일 | 검사 |
|---|---|---|---|
| POST | `/api/role` | 역할 최초 선택 | 로그인함, **프로필이 아직 없음**(있으면 「막힘」 — 역할 변경 금지) |
| POST | `/api/contests` | 대회 개최 | `setter`, 길이 6분~24시간, 시작 시각이 지금 이후 |
| POST | `/api/contests/[id]/source` | 자료 저장 | `setter`, 자기 대회, 시작 전 |
| POST | `/api/contests/[id]/questions` | 문항 저장(초안) | `setter`, 자기 대회, 시작 전 |
| POST | `/api/contests/[id]/ai-draft` | AI 초안 생성 | `setter`, 자기 대회, 시작 전. 실패하면 「실패」 |
| POST | `/api/questions/[id]/approve` | 승인 | `setter`, 자기 대회, 시작 전, **네 조건 통과** |
| POST | `/api/contests/[id]/attempt` | 응시 시작 | `player`, 자기 대회 아님, 진행 중, 승인 문항 5~20개, **기존 응시 없음** |
| POST | `/api/attempts/[id]/leave` | 이탈 횟수 +1 | 자기 응시, 미제출 |
| POST | `/api/attempts/[id]/submit` | 제출 | 자기 응시, **미제출**(제출했으면 「막힘」) |

### 5.1 승인 검증 (공고 2.5절 3번)

`/api/questions/[id]/approve` 가 다음을 모두 확인한다. 하나라도 어긋나면 승인하지 않고 「막힘」.

1. **최상급 표현 검사** — 본문에 「가장」·「최초」·「최고」·「제일」·「최대」·「최소」 가 있으면 `criterion` 이 비어 있으면 안 된다
2. **근거 문장 대조** — `evidence` 가 비어 있지 않고, 그 문장이 `qz_contests.source_text` **안에 그대로 들어 있어야** 한다
   - 공백·줄바꿈만 다른 경우를 흡수하기 위해 양쪽에서 연속 공백을 한 칸으로 줄인 뒤 비교한다
3. **출처 검사** — `evidence_source` 가 비어 있으면 안 된다
4. **선택지 중복 검사** — `choices` 4개가 서로 달라야 한다 (앞뒤 공백을 떼고 비교)

### 5.2 제출 처리

```
1. 자기 응시인가? 아니면 「막힘」
2. 이미 제출했는가? 그렇다면 「막힘: 이미 냈음」   ← 답안 수정 금지
3. submitted_at = now()  (서버 시각)
4. late = (submitted_at - started_at) > 5분
5. 답안을 섞기 전 번호로 되돌려 qz_responses 에 저장
6. score = 맞힌 개수.  단 late 이면 score = 0
7. result = late ? 「지각」 : 「제출」
```

⚠️ **제한 시간이 지나도 응시 화면은 그대로 열려 있어야 한다** (12/4 보완). 타이머가 0이 되어도 문항·선택지·제출 단추를 치우지 않는다. 채점 프로그램이 300초+15초쯤에 이 화면에서 답을 골라 제출한다.

### 5.3 순위표 계산

```sql
-- 제한 시간 안에 제출한 응시만
where submitted_at is not null
  and late = false
order by score desc,
         floor(extract(epoch from (submitted_at - started_at))) asc
```

순위는 **점수와 걸린 시간(초, 버림)이 모두 같으면 같은 순위**, 다음 순위는 인원만큼 건너뛴다 (`RANK()` 와 같은 방식).

`rank`·`score`·`elapsed` 에는 **숫자만** 넣는다.

## 6. 금지한 동작을 어떻게 막는가

공고 2.4절은 화면에서 **숨기거나 / 누를 수 없게 하거나 / 「막힘」을 보여 주는** 세 가지를 모두 인정한다. 하지만 화면 처리는 표시일 뿐이고, **요청 자체는 서버가 막아야** 한다.

| 금지한 동작 | 화면 | 서버·DB |
|---|---|---|
| 응시자가 대회 개최 | 칸을 숨김 | 역할 검사 → 「막힘」 |
| 출제자가 자기 대회에 응시 | `start-attempt` 숨김 | `setter_id = user_id` 면 거부 |
| 남의 대회 문항 등록·수정 | 칸을 숨김 | 소유자 검사 |
| 시작 시각 지난 대회 수정 | 단추 비활성 | 시각 검사 |
| 한 대회에 두 번 응시 | 단추를 「이어 풀기」로 바꿈 | `unique(contest_id, player_id)` 제약 |
| 제출한 답안 수정 | 단추 비활성 | `submitted_at` 이 있으면 거부 |
| 정답 공개 전 정답 열람 | 화면에 안 그림 | `correct_choice` 열 권한 없음 + 서버가 시각 확인 |
| 남의 답안 열람 | 링크 없음 | `qz_attempts`·`qz_responses` 권한 없음 + 소유자 검사 |
| 점수·역할 변경 | 칸 없음 | 그런 라우트를 만들지 않음 + 테이블 쓰기 권한 없음 |

## 7. AI 문항 초안

- 오픈라우터를 **서버 라우트에서만** 호출한다. 키는 `OPENROUTER_API_KEY`
- 입력: `qz_contests.source_text`
- 출력: 본문·선택지 4개·정답 번호·판단 기준·근거 문장·근거의 출처를 담은 JSON
- 만든 초안은 `approved = false`, `origin = 'ai'` 로 저장한다 — **AI가 만들었다고 해서 승인 검증을 건너뛰지 않는다**
- **실패 처리** (공고 2.5절 2번, 강의 6장)
  - 호출 실패, 시간 초과, JSON 파싱 실패 — 어느 경우든 `result` 에 「실패」를 보여 주고 손으로 넣는 칸을 안내한다
  - 앱이 멈추거나 빈 화면이 되지 않게 한다

## 8. 화면 이탈 기록

```
document.visibilitychange 에서 document.hidden === true 가 되면
  → POST /api/attempts/[id]/leave
  → qz_attempts.leave_count += 1
```

- 막지 않고 **기록만** 한다
- 응시 화면에 자기 횟수를 보여 준다: 「응시 화면을 N번 벗어났습니다. 이 횟수는 출제자에게 보입니다.」
- 출제자는 응시 목록에서 `leave-count` 로 본다
- 점수에 영향을 주지 않는다

## 9. 고려했다가 버린 방식

| 방식 | 버린 까닭 |
|---|---|
| **강의 7장 방식만 쓰기** | publishable 키로 Data API를 직접 때리는 경로가 열린 채 남는다. 허점 점검에서 가장 크게 깎일 자리 |
| **강의 8장 방식만 쓰기(RLS만)** | 정답 공개 시각·지각 판정·섞기 같은 시각 의존 규칙을 전부 SQL 정책으로 표현해야 해서 복잡하고, 실수가 곧 구멍이 된다. 서버 시각 기준이라는 요구와도 맞추기 어렵다 |
| **브라우저에 Supabase 클라이언트를 넓게 열고 RLS로만 거르기** | 정책 하나만 잘못 써도 바로 노출된다. 열어 둔 면이 넓을수록 점검할 곳이 늘어난다 |
| **섞기를 화면에서 매번 계산** | 새로 고치면 순서가 바뀌어 공고 2.2절 4번(같은 응시 이어 풀기)을 어긴다 |

## 10. 남겨 둔 판단

- 화면 디자인(색·여백)은 구현하면서 정한다. 채점은 `data-testid` 로 하므로 겉모습은 점수와 무관하다
- AI 모델은 오픈라우터의 무료 모델 중 JSON 출력이 안정적인 것을 구현 단계에서 고른다
- 추가 인덱스는 구현 뒤 필요할 때 더한다
