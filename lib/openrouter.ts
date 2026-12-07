// 작성일: 2026-12-08 03:50 (KST)
// 수정일: 2026-12-08 04:12 (KST) — 무료 모델 목록을 오픈라우터에 직접 물어보고 고르도록 바꿈
//
// 오픈라우터 호출. 서버에서만 쓴다. 키는 브라우저로 내려가지 않는다. (공고 2.7.1항)
//
// 왜 목록을 물어보는가:
//   처음에는 모델 이름을 코드에 박아 두었는데,
//   2026-12-08 에 그 모델들의 :free 판이 모두 없어져 404 가 났다.
//     "This model is unavailable for free. The paid version is available now"
//   채점 기간(12/15~16)에 같은 일이 또 일어나면 기본 기능 ⑧ 이 실패하므로,
//   호출할 때마다 https://openrouter.ai/api/v1/models 로 지금 무료인 모델을 받아
//   그중 글을 만들어 내는 모델을 차례로 시도한다.
import 'server-only';

export type AiDraft = {
  body: string;
  choices: string[];
  correct_choice: number;
  criterion: string;
  evidence: string;
  evidence_source: string;
};

/** 목록을 못 받았을 때 쓸 최후의 후보 (2026-12-08 에 무료로 확인한 것) */
const LAST_RESORT = ['nvidia/nemotron-3-ultra-550b-a55b:free', 'particle-ai/particle-1:free'];

/** 글을 만들어 내는 모델이 아니라 걸러 낼 이름 조각 */
const NOT_FOR_TEXT = ['rerank', 'embed', 'decider', 'toolcall', 'moderation', 'whisper', 'tts'];

type ModelInfo = {
  id?: string;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { input_modalities?: string[]; output_modalities?: string[] };
};

/** 지금 무료로 쓸 수 있는, 글을 만들어 내는 모델 목록을 받아 온다 */
async function freeTextModels(key: string): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch('https://openrouter.ai/api/v1/models', {
      headers: { Authorization: `Bearer ${key}` },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`모델 목록 응답 ${res.status}`);

    const data = await res.json();
    const list: ModelInfo[] = Array.isArray(data?.data) ? data.data : [];

    const free = list.filter((m) => {
      const id = String(m.id ?? '');
      if (!id) return false;
      if (Number(m.pricing?.prompt ?? '1') !== 0) return false;
      if (Number(m.pricing?.completion ?? '1') !== 0) return false;

      const out = m.architecture?.output_modalities;
      if (Array.isArray(out) && out.length > 0 && !out.includes('text')) return false;

      const low = id.toLowerCase();
      if (NOT_FOR_TEXT.some((w) => low.includes(w))) return false;

      return true;
    });

    // :free 가 붙은 것을 먼저 쓴다
    free.sort((a, b) => {
      const af = String(a.id).endsWith(':free') ? 0 : 1;
      const bf = String(b.id).endsWith(':free') ? 0 : 1;
      return af - bf;
    });

    return free.map((m) => String(m.id));
  } finally {
    clearTimeout(timer);
  }
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) throw new Error('JSON 을 찾지 못했습니다');
    return JSON.parse(trimmed.slice(start, end + 1));
  }
}

function buildPrompt(sourceText: string): string {
  return [
    '다음 자료만 보고 4지선다 퀴즈 문항 1개를 만들어라.',
    '',
    '반드시 지킬 것:',
    '1. 정답은 자료에서 확인할 수 있어야 한다.',
    '2. evidence 는 자료에 있는 문장을 한 글자도 바꾸지 말고 그대로 옮긴다.',
    '3. 선택지 4개는 서로 달라야 한다.',
    '4. 본문이나 선택지에 「가장」·「최초」·「최고」·「제일」·「최대」·「최소」 를 쓰면',
    '   criterion 에 무엇으로 쟀는지와 언제 기준인지를 적는다. 안 쓰면 criterion 은 빈 문자열로 둔다.',
    '5. 실제 사람의 이름이나 학번을 쓰지 않는다.',
    '',
    '아래 JSON 형식만 출력하고 다른 말은 쓰지 마라.',
    '{"body":"...","choices":["...","...","...","..."],"correct_choice":1,',
    ' "criterion":"...","evidence":"...","evidence_source":"..."}',
    '',
    '자료:',
    sourceText,
  ].join('\n');
}

function parseDraft(content: string): AiDraft {
  const parsed = extractJson(content) as Partial<AiDraft>;
  const choices = Array.isArray(parsed.choices) ? parsed.choices.map((c) => String(c ?? '').trim()) : [];
  const correct = Number(parsed.correct_choice);

  if (!String(parsed.body ?? '').trim()) throw new Error('본문이 없습니다');
  if (choices.length !== 4 || choices.some((c) => !c)) throw new Error('선택지가 4개가 아닙니다');
  if (!Number.isInteger(correct) || correct < 1 || correct > 4) throw new Error('정답 번호가 올바르지 않습니다');

  return {
    body: String(parsed.body).trim(),
    choices,
    correct_choice: correct,
    criterion: String(parsed.criterion ?? '').trim(),
    evidence: String(parsed.evidence ?? '').trim(),
    evidence_source: String(parsed.evidence_source ?? '').trim(),
  };
}

async function callOnce(model: string, prompt: string, key: string): Promise<AiDraft> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.4 }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`응답 ${res.status} ${detail.slice(0, 160)}`);
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('빈 응답');
    return parseDraft(content);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 자료를 주고 문항 초안 1개를 만든다.
 * 모델을 차례로 시도하고, 모두 실패하면 예외를 던진다.
 * 부르는 쪽에서 result 에 「실패」를 보여 준다. (공고 2.5절 2번)
 */
export async function makeDraft(sourceText: string): Promise<AiDraft> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY 가 없습니다');

  const fromEnv = (process.env.OPENROUTER_MODEL ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let discovered: string[] = [];
  try {
    discovered = await freeTextModels(key);
    console.log(`[qz] 무료 모델 ${discovered.length}개 확인: ${discovered.slice(0, 5).join(', ')}`);
  } catch (e) {
    console.error('[qz] 모델 목록을 받지 못함:', e instanceof Error ? e.message : e);
  }

  // 환경 변수 → 받아 온 목록 → 최후의 후보 순서로, 중복은 뺀다
  const candidates = [...new Set([...fromEnv, ...discovered, ...LAST_RESORT])].slice(0, 8);
  if (candidates.length === 0) throw new Error('쓸 수 있는 모델이 없습니다');

  const tried: string[] = [];
  for (const model of candidates) {
    try {
      const draft = await callOnce(model, buildPrompt(sourceText), key);
      console.log(`[qz] AI 초안 성공: ${model}`);
      return draft;
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      tried.push(`${model} → ${why}`);
      console.error(`[qz] 모델 실패: ${model} → ${why}`);
    }
  }

  throw new Error(`모든 모델 실패\n${tried.join('\n')}`);
}
