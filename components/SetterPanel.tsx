// 작성일: 2026-12-08 03:25 (KST)
// 수정일: 2026-12-08 03:55 (KST) — AI 초안 단추 추가 (공고 2.6.4항 ai-draft)
// 출제자가 쓰는 칸 전부. 공고 2.6.4항·2.6.5항
//
// result 표지는 이 화면에 하나만 둔다. 채점 프로그램이 하나만 찾기 때문이다.
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export type Draft = {
  id: string;
  body: string;
  choices: string[];
  correct_choice: number;
  criterion: string | null;
  evidence: string | null;
  evidence_source: string | null;
  origin: string;
};

type Props = {
  contestId: string;
  initialSource: string;
  drafts: Draft[];
  approved: Draft[];
  locked: boolean;
};

export default function SetterPanel({ contestId, initialSource, drafts, approved, locked }: Props) {
  const router = useRouter();
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);

  const [source, setSource] = useState(initialSource);

  const [body, setBody] = useState('');
  const [c1, setC1] = useState('');
  const [c2, setC2] = useState('');
  const [c3, setC3] = useState('');
  const [c4, setC4] = useState('');
  const [correct, setCorrect] = useState('1');
  const [criterion, setCriterion] = useState('');
  const [evidence, setEvidence] = useState('');
  const [evidenceSource, setEvidenceSource] = useState('');

  async function send(url: string, payload?: unknown) {
    setBusy(true);
    setResult('');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload ?? {}),
    });
    const data = await res.json().catch(() => ({ result: '막힘: 응답을 읽지 못했습니다' }));
    setBusy(false);
    setResult(String(data.result ?? ''));
    if (res.ok) router.refresh();
    return res.ok;
  }

  async function saveSource(e: React.FormEvent) {
    e.preventDefault();
    await send(`/api/contests/${contestId}/source`, { source_text: source });
  }

  async function aiDraft() {
    // 공고 2.5절 1번 — source-text 의 자료로 초안을 만든다.
    // 실패하면 result 에 「실패」가 나오고, 아래 문항 넣기 칸으로 직접 등록하면 된다.
    await send(`/api/contests/${contestId}/ai-draft`);
  }

  async function saveQuestion(e: React.FormEvent) {
    e.preventDefault();
    const okRes = await send(`/api/contests/${contestId}/questions`, {
      body,
      choice_1: c1,
      choice_2: c2,
      choice_3: c3,
      choice_4: c4,
      correct_choice: Number(correct),
      criterion,
      evidence,
      evidence_source: evidenceSource,
    });
    if (okRes) {
      setBody(''); setC1(''); setC2(''); setC3(''); setC4('');
      setCorrect('1'); setCriterion(''); setEvidence(''); setEvidenceSource('');
    }
  }

  async function approve(questionId: string) {
    await send(`/api/questions/${questionId}/approve`);
  }

  return (
    <>
      {/* ── 대회의 자료 ─────────────────────────────── */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>대회의 자료</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          문항의 근거 문장은 이 자료에서 그대로 따온 것이어야 승인됩니다.
        </p>
        <form onSubmit={saveSource}>
          <textarea
            data-testid="source-text"
            rows={6}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            disabled={locked}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button data-testid="source-save" type="submit" disabled={busy || locked}>
              자료 저장
            </button>
            <button data-testid="ai-draft" type="button" onClick={aiDraft} disabled={busy || locked}>
              AI 초안 만들기
            </button>
          </div>
        </form>
        <p className="muted" style={{ margin: '8px 0 0' }}>
          AI 초안이 실패하면 아래 「문항 넣기」 칸으로 직접 등록하세요.
        </p>
      </div>

      {/* ── 문항 넣기 ──────────────────────────────── */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>문항 넣기</h2>
        <form onSubmit={saveQuestion}>
          <label htmlFor="question-body">본문</label>
          <textarea
            id="question-body"
            data-testid="question-body"
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={locked}
          />

          {[
            { n: 1, v: c1, set: setC1 },
            { n: 2, v: c2, set: setC2 },
            { n: 3, v: c3, set: setC3 },
            { n: 4, v: c4, set: setC4 },
          ].map(({ n, v, set }) => (
            <div key={n}>
              <label htmlFor={`question-choice-${n}`}>선택지 {n}</label>
              <input
                id={`question-choice-${n}`}
                data-testid={`question-choice-${n}`}
                value={v}
                onChange={(e) => set(e.target.value)}
                disabled={locked}
              />
            </div>
          ))}

          <label htmlFor="question-correct">정답 (선택지 번호 1~4)</label>
          <input
            id="question-correct"
            data-testid="question-correct"
            type="number"
            min={1}
            max={4}
            value={correct}
            onChange={(e) => setCorrect(e.target.value)}
            disabled={locked}
          />

          <label htmlFor="question-criterion">판단 기준</label>
          <input
            id="question-criterion"
            data-testid="question-criterion"
            value={criterion}
            onChange={(e) => setCriterion(e.target.value)}
            disabled={locked}
            placeholder="무엇으로 잰 것인지, 언제 기준인지"
          />

          <label htmlFor="question-evidence">근거 문장</label>
          <textarea
            id="question-evidence"
            data-testid="question-evidence"
            rows={2}
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            disabled={locked}
            placeholder="위 자료에서 그대로 따온 문장"
          />

          <label htmlFor="question-evidence-source">근거의 출처</label>
          <input
            id="question-evidence-source"
            data-testid="question-evidence-source"
            value={evidenceSource}
            onChange={(e) => setEvidenceSource(e.target.value)}
            disabled={locked}
            placeholder="자료를 어디서 가져왔는지"
          />

          <button data-testid="question-save" type="submit" disabled={busy || locked} style={{ marginTop: 12 }}>
            저장
          </button>
        </form>
      </div>

      {/* ── 결과 안내 (이 화면에 하나만) ─────────────── */}
      {result && (
        <p data-testid="result" className={result.startsWith('막힘') || result.startsWith('실패') ? 'danger' : ''}>
          {result}
        </p>
      )}

      {/* ── 초안 목록 ──────────────────────────────── */}
      <h2>초안 {drafts.length}개</h2>
      {drafts.length === 0 && <p className="muted">아직 초안이 없습니다.</p>}
      {drafts.map((q) => (
        <div className="card" key={q.id}>
          <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{q.body}</p>
          <ol style={{ margin: '0 0 8px', paddingLeft: 20 }}>
            {q.choices.map((c, i) => (
              <li key={i} style={{ fontWeight: i + 1 === q.correct_choice ? 600 : 400 }}>
                {c}
                {i + 1 === q.correct_choice && <span className="muted"> (정답)</span>}
              </li>
            ))}
          </ol>
          <p className="muted" style={{ margin: '0 0 8px' }}>
            판단 기준: {q.criterion || '없음'} · 근거: {q.evidence || '없음'} · 출처: {q.evidence_source || '없음'}
            {q.origin === 'ai' && ' · AI 초안'}
          </p>
          <button
            data-testid="question-approve"
            type="button"
            onClick={() => approve(q.id)}
            disabled={busy || locked}
          >
            승인
          </button>
        </div>
      ))}

      {/* ── 승인한 문항 (question-approve 를 두지 않는다) ── */}
      <h2>승인한 문항 {approved.length}개</h2>
      {approved.length === 0 && <p className="muted">아직 승인한 문항이 없습니다.</p>}
      {approved.map((q) => (
        <div className="card" key={q.id}>
          <p style={{ margin: 0, fontWeight: 600 }}>{q.body}</p>
          <p className="muted" style={{ margin: '4px 0 0' }}>승인됨</p>
        </div>
      ))}
    </>
  );
}
