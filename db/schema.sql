-- 작성일: 2026-12-08 02:45 (KST)
-- 수정일: 2026-12-08 03:10 (KST) — service_role 에 Data API 권한을 돌려주는 4.5절 추가
-- 공정한 온라인 퀴즈 대회 웹 앱 — DB 정의 (테이블, 제약, 정책)
-- 공고 2.7.2항: 마감 판의 DB 정의를 db/schema.sql 로 저장소에 넣어야 함
--
-- 접근 제한의 큰 그림 (docs/DESIGN.md 1절)
--   공고 4.1절 3번에 따라 Supabase 주소와 publishable 키가 제출된다.
--   그러므로 채점자는 앱을 거치지 않고 Data API 를 직접 호출할 수 있다.
--   여기서는 "기본은 전부 거부" 로 두고, 외부인도 봐야 하는 대회 목록만 연다.
--   그 밖의 모든 읽기·쓰기는 서버 라우트가 secret 키로 처리한다.

-- ============================================================
-- 1. 테이블
-- ============================================================

-- 사용자 프로필. 역할은 한 번 정하면 바꿀 수 없다 (공고 2.1절)
create table if not exists qz_profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 40),
  role         text not null check (role in ('setter', 'player')),
  created_at   timestamptz not null default now()
);

-- 대회. 길이는 6분 이상 24시간 이하 (공고 2.2절 3번)
create table if not exists qz_contests (
  id          uuid primary key default gen_random_uuid(),
  setter_id   uuid not null references qz_profiles(user_id) on delete cascade,
  title       text not null check (length(btrim(title)) between 1 and 100),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  -- 출제자가 붙여 넣은 대회의 자료. 근거 문장 대조에 쓴다 (공고 2.5절 3번·4번)
  source_text text,
  created_at  timestamptz not null default now(),
  constraint qz_contests_duration check (
    ends_at >= starts_at + interval '6 minutes'
    and ends_at <= starts_at + interval '24 hours'
  )
);

-- 문항. 저장하면 초안(approved=false)이고, 승인을 거쳐야 대회에서 쓰인다 (공고 2.2절 2번)
create table if not exists qz_questions (
  id              uuid primary key default gen_random_uuid(),
  contest_id      uuid not null references qz_contests(id) on delete cascade,
  body            text not null check (length(btrim(body)) > 0),
  -- 선택지 4개. 섞기 전, 출제자가 넣은 순서
  choices         text[] not null check (array_length(choices, 1) = 4),
  -- 정답 번호 1~4. 섞기 전 순서의 번호 (공고 2.7.3항)
  correct_choice  int not null check (correct_choice between 1 and 4),
  approved        boolean not null default false,
  -- 승인 조건에 쓰는 세 칸 (공고 2.5절 3번·4번)
  criterion       text,  -- 판단 기준   question-criterion
  evidence        text,  -- 근거 문장   question-evidence
  evidence_source text,  -- 근거의 출처 question-evidence-source
  -- 손으로 넣은 것인지 AI 초안인지
  origin          text not null default 'manual' check (origin in ('manual', 'ai')),
  created_at      timestamptz not null default now()
);

-- 응시. 한 대회에 한 번만 (공고 2.2절 4번)
create table if not exists qz_attempts (
  id             uuid primary key default gen_random_uuid(),
  contest_id     uuid not null references qz_contests(id) on delete cascade,
  player_id      uuid not null references qz_profiles(user_id) on delete cascade,
  started_at     timestamptz not null default now(),
  submitted_at   timestamptz,
  score          int check (score is null or score >= 0),
  -- 제한 시간(5분)이 지난 뒤 낸 답안 (공고 2.2절 5번)
  late           boolean not null default false,
  -- 응시 화면을 벗어난 횟수. 점수에 영향을 주지 않는다 (공고 2.2절 8번)
  leave_count    int not null default 0 check (leave_count >= 0),
  -- 이 응시에서 문항을 보여 줄 순서 (공고 2.2절 7번)
  question_order uuid[] not null,
  -- 문항마다 선택지를 보여 줄 순서. 예: {"<question_id>": [3,1,4,2]}
  choice_order   jsonb not null,
  -- ★ 한 대회에 한 번만 응시할 수 있게 DB 가 막는다.
  --   서버 코드에 구멍이 나도 두 번째 응시가 만들어지지 않는다.
  constraint qz_attempts_once unique (contest_id, player_id)
);

-- 답안. 제출한 뒤에는 바꿀 수 없다 (공고 2.3절 5번)
create table if not exists qz_responses (
  attempt_id  uuid not null references qz_attempts(id) on delete cascade,
  question_id uuid not null references qz_questions(id) on delete cascade,
  -- 고른 선택지 번호 1~4. 섞기 전 순서의 번호 (공고 2.7.3항)
  choice      int not null check (choice between 1 and 4),
  primary key (attempt_id, question_id)
);

-- ============================================================
-- 2. 인덱스
-- ============================================================

create index if not exists qz_contests_starts_idx   on qz_contests (starts_at desc);
create index if not exists qz_questions_contest_idx on qz_questions (contest_id, approved);
create index if not exists qz_attempts_contest_idx  on qz_attempts (contest_id);
create index if not exists qz_attempts_player_idx   on qz_attempts (player_id);

-- ============================================================
-- 3. RLS 켜기 — 정책이 없으면 모두 거부된다
-- ============================================================

alter table qz_profiles  enable row level security;
alter table qz_contests  enable row level security;
alter table qz_questions enable row level security;
alter table qz_attempts  enable row level security;
alter table qz_responses enable row level security;

-- ============================================================
-- 4. 테이블 권한 — 기본은 전부 거두고, 꼭 필요한 것만 연다
-- ============================================================
--
-- RLS 정책은 "행"만 거른다. "열"은 테이블 권한으로만 막을 수 있다.
-- 그래서 qz_questions.correct_choice 와 qz_contests.source_text 를
-- 지키려면 아래처럼 열을 골라 권한을 주어야 한다.

revoke all on qz_profiles  from anon, authenticated;
revoke all on qz_contests  from anon, authenticated;
revoke all on qz_questions from anon, authenticated;
revoke all on qz_attempts  from anon, authenticated;
revoke all on qz_responses from anon, authenticated;

-- 대회 목록과 대회 화면은 외부인도 볼 수 있어야 한다 (공고 2.1절).
-- 이 네 열만 연다. source_text 는 일부러 뺐다.
--
-- setter_id 를 뺀 까닭 (2026-12-10, Supabase MCP 로 점검하다가 좁힘):
--   이 앱은 브라우저에서 데이터베이스를 직접 읽지 않는다.
--   lib/supabase/client.ts 는 로그인·로그아웃에만 쓰이고,
--   클라이언트 코드에 .from() 호출이 하나도 없다.
--   따라서 대회를 연 사람의 고유 번호를 바깥에 열어 둘 까닭이 없다.
--   공고 2.7.3항은 setter_id 열이 "표에 있어야" 한다고 요구할 뿐,
--   공개하라고 요구하지 않는다.
grant select (id, title, starts_at, ends_at)
  on qz_contests to anon, authenticated;

-- 그 밖의 테이블은 권한을 주지 않는다. 따라서 publishable 키로는
--   · qz_questions        (정답 correct_choice 포함)
--   · qz_attempts         (남의 점수·시각)
--   · qz_responses        (남의 답안)
--   · qz_profiles         (남의 역할)
--   · qz_contests.source_text
-- 를 읽거나 쓸 수 없다.

-- ============================================================
-- 4.5 service_role 에는 권한을 돌려준다
-- ============================================================
--
-- 프로젝트를 만들 때 「Grant API access to new tables automatically」를 껐다.
-- 이 설정이 꺼져 있으면 새 테이블에서 select/insert/update/delete 권한이
-- anon·authenticated 뿐 아니라 service_role 에서도 거둬진다.
--
-- 확인한 방법 (2026-12-08):
--   select grantee, table_name, privilege_type
--     from information_schema.role_table_grants
--    where table_schema='public' and table_name like 'qz\\_%'
--      and grantee in ('anon','authenticated','service_role');
--   → service_role 에 REFERENCES / TRIGGER / TRUNCATE 만 15줄.
--     select·insert·update·delete 가 없어서 서버 라우트가 아무것도 못 했다.
--
-- service_role 은 서버에서만 쓰는 secret 키의 역할이고 브라우저로 내려가지 않는다.
-- 서버 라우트는 권한을 받은 뒤에도 로그인·역할·소유자·시각을 직접 확인한다.

grant select, insert, update, delete on qz_profiles  to service_role;
grant select, insert, update, delete on qz_contests  to service_role;
grant select, insert, update, delete on qz_questions to service_role;
grant select, insert, update, delete on qz_attempts  to service_role;
grant select, insert, update, delete on qz_responses to service_role;

-- ============================================================
-- 5. RLS 정책 — 권한이 열린 뒤에 행을 한 번 더 거른다
-- ============================================================

-- 대회는 누구나 읽을 수 있다 (외부인 포함).
drop policy if exists qz_contests_select_all on qz_contests;
create policy qz_contests_select_all
  on qz_contests for select
  to anon, authenticated
  using (true);

-- 자기 프로필만 읽을 수 있다.
-- (테이블 권한을 주지 않았으므로 지금은 이 정책에 닿지 않는다.
--  나중에 권한을 열게 되더라도 남의 프로필은 막히도록 미리 둔다.)
drop policy if exists qz_profiles_select_own on qz_profiles;
create policy qz_profiles_select_own
  on qz_profiles for select
  to authenticated
  using (user_id = auth.uid());

-- 자기 응시만 읽을 수 있다.
drop policy if exists qz_attempts_select_own on qz_attempts;
create policy qz_attempts_select_own
  on qz_attempts for select
  to authenticated
  using (player_id = auth.uid());

-- 자기 응시의 답안만 읽을 수 있다 (공고 2.3절 3번).
drop policy if exists qz_responses_select_own on qz_responses;
create policy qz_responses_select_own
  on qz_responses for select
  to authenticated
  using (
    exists (
      select 1 from qz_attempts a
      where a.id = qz_responses.attempt_id
        and a.player_id = auth.uid()
    )
  );

-- 문항은 승인되었고, 그 대회가 시작된 뒤에만 읽을 수 있다.
-- 정답(correct_choice)은 열 권한이 없으므로 이 정책과 무관하게 막힌다.
drop policy if exists qz_questions_select_open on qz_questions;
create policy qz_questions_select_open
  on qz_questions for select
  to authenticated
  using (
    approved = true
    and exists (
      select 1 from qz_contests c
      where c.id = qz_questions.contest_id
        and now() >= c.starts_at
    )
  );

-- ★ INSERT / UPDATE / DELETE 정책은 어느 테이블에도 두지 않는다.
--   그러므로 publishable 키로는 아무것도 쓸 수 없다.
--   점수·역할·답안·승인 상태를 직접 바꾸는 길이 없다 (공고 2.3절 5번).
--   모든 쓰기는 서버 라우트가 secret 키로 처리하며,
--   라우트마다 로그인·역할·소유자·시각을 직접 확인한다.

-- ============================================================
-- 6. 확인용 조회
-- ============================================================
-- 아래를 실행하면 현재 권한과 정책을 볼 수 있다.
--
-- select grantee, table_name, privilege_type, column_name
--   from information_schema.column_privileges
--  where table_name like 'qz\_%' and grantee in ('anon','authenticated')
--  order by table_name, grantee;
--
-- select tablename, policyname, roles, cmd, qual
--   from pg_policies
--  where tablename like 'qz\_%'
--  order by tablename, policyname;
