---
name: testid-check
description: 화면의 data-testid 가 기말 과제 공고 2.6절과 맞는지 점검한다. 화면을 만들거나 고친 뒤, 배포 전에 쓴다.
---

<!-- 작성일: 2026-12-08 02:50 (KST) -->

# 채점용 표지 점검

공고 2.6절의 `data-testid` 는 채점 프로그램이 화면 요소를 찾는 유일한 수단이다. 이름이 틀리면 채점 프로그램이 멈추고, **그 뒤에 평가하는 기본 기능·규칙 준수·허점 점검이 모두 실패**한다 (공고 3.2절 5번).

## 공고가 정한 이름 44개

```
login-email, login-password, login-submit, login-github, logout,
contest-title, contest-starts, contest-ends, contest-save, contest-new,
question-body, question-choice-1, question-choice-2, question-choice-3, question-choice-4,
question-correct, question-save, source-text, source-save, ai-draft,
question-criterion, question-evidence, question-evidence-source, question-approve,
contest-link, start-attempt, attempt-question, answer-choice, leave-count,
submit-answers, result,
my-answers, my-score, my-answer-row, my-choice, correct-choice, my-answers-link,
leaderboard-row, rank, name, score, elapsed, leaderboard-link,
build-sha, submitter
```

이 목록에 없는 이름은 쓰지 않는다. 목록에 없는 요소에는 표지를 붙이지 않아도 된다.

## 1단계 — 코드에서 점검

저장소 전체에서 `data-testid` 를 뽑아 위 목록과 대조한다.

```bash
grep -rhoP 'data-testid="\K[^"]+' app components 2>/dev/null | sort -u
```

- 위 44개에 없는 이름이 나오면 **오타**다. 고친다
- 화면별로 있어야 할 표지가 빠졌는지 아래 표로 확인한다

## 2단계 — 브라우저에서 점검

화면마다 공고 2.6.11항의 코드를 콘솔에 붙여 넣는다. 붙여 넣기가 막히면 `allow pasting` 을 치고 Enter 한 뒤 다시 붙여 넣는다.

```js
/* 기말 과제 표지 점검(공고 2.6절) */
(() => {
  const ALL = ['login-email', 'login-password', 'login-submit', 'login-github', 'logout', 'contest-title',
    'contest-starts', 'contest-ends', 'contest-save', 'contest-new', 'question-body', 'question-choice-1',
    'question-choice-2', 'question-choice-3', 'question-choice-4', 'question-correct', 'question-save',
    'source-text', 'source-save', 'ai-draft', 'question-criterion', 'question-evidence',
    'question-evidence-source', 'question-approve', 'contest-link', 'start-attempt', 'attempt-question',
    'answer-choice', 'leave-count', 'submit-answers', 'result', 'my-answers', 'my-score', 'my-answer-row',
    'my-choice', 'correct-choice', 'my-answers-link', 'leaderboard-row', 'rank', 'name', 'score', 'elapsed',
    'leaderboard-link', 'build-sha', 'submitter'];
  const here = [...new Set([...document.querySelectorAll('[data-testid]')]
    .map((e) => e.getAttribute('data-testid')))];
  const ok = ALL.filter((t) => here.includes(t));
  const bad = here.filter((t) => !ALL.includes(t));
  console.log(`① 이 화면에 있는 공고 표지 ${ok.length}개: ${ok.join(', ') || '없음'}\n`
    + `② 공고에 없는 이름(오타 의심) ${bad.length}개: ${bad.join(', ') || '없음'}\n`);
})();
```

② 줄에 뭔가 나오면 철자를 고친다.

## 화면별로 있어야 할 표지

| 화면 | 표지 |
|---|---|
| 첫 화면 (로그아웃) | `login-email`, `login-password`, `login-submit`, `login-github`, `contest-link`, `build-sha`, `submitter` |
| 첫 화면 (출제자) | 위 + `logout`, `contest-title`, `contest-starts`, `contest-ends`, `contest-save` |
| 대회 화면 (출제자·자기 대회) | `source-text`, `source-save`, `ai-draft`, `question-body`, `question-choice-1`~`4`, `question-correct`, `question-criterion`, `question-evidence`, `question-evidence-source`, `question-save`, `question-approve`, `result`, `leaderboard-link` |
| 대회 화면 (응시자) | `start-attempt`, `my-answers-link`, `leaderboard-link` |
| 응시 화면 | `attempt-question`, `answer-choice`, `submit-answers`, `result` |
| 내 답안 | `my-answers`, `my-score`, `my-answer-row`, `my-choice`, (공개 뒤) `correct-choice` |
| 순위표 | `leaderboard-row`, `rank`, `name`, `score`, `elapsed` |
| 응시 목록 (출제자) | `leave-count` |

## 구조도 함께 확인

이름만 맞아도 구조가 틀리면 채점 프로그램이 찾지 못한다.

### 선택지가 문항 안에 있는지 (12/4 보완)

```js
document.querySelectorAll('[data-testid="attempt-question"]').forEach((q, i) =>
  console.log(i, q.querySelectorAll('[data-testid="answer-choice"]').length));
```

→ 모든 줄이 `4` 여야 한다.

### 초안 카드 구조 (12/4 보완)

- 초안의 **본문 글과 `question-approve` 가 같은 카드(표라면 같은 행) 안**에 있어야 한다
- 그 카드 안에 다른 초안의 본문이 있으면 안 된다
- 본문은 **글자로** 보여야 한다. 입력 칸의 `value` 로만 두면 채점 프로그램이 찾지 못한다

### 붙이면 안 되는 곳

- `start-attempt` — 이어 풀기 단추에는 붙이지 않는다
- `question-approve` — 승인한 문항에는 붙이지 않는다. 승인 취소 단추를 둔다면 다른 이름을 쓴다

### 값의 형식

- `rank`, `score`, `elapsed` 에는 **숫자만**. 「3점」·「3/5」는 틀림
- `result` 의 첫 낱말: 「제출」 / 「지각」 / 「막힘」 / 「실패」
- `build-sha` 는 커밋 번호 앞 7자리, `submitter` 는 `1975 정수현`
- `build-sha` 와 `submitter` 는 **로그인하지 않은 첫 화면에도** 보여야 한다

## 주의

이 점검은 **표지만** 확인한다. 통과했다고 채점을 통과한다는 뜻이 아니다. 동작은 `docs/TEST-PLAN.md` 로 따로 확인한다.
