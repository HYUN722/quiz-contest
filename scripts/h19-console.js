// 작성일: 2026-12-10 01:45 (KST)
//
// H19 — 서버 라우트가 엉뚱한 입력을 걸러내는지 확인한다.
//
// 로그인하지 않고 부르면 「로그인이 필요합니다」에서 먼저 막혀 입력 검증까지
// 가지 못한다. 그래서 반드시 아래 상태에서 실행해야 한다.
//
//  1) 배포 앱에 출제자 계정으로 로그인한다
//  2) 아직 시작하지 않은 자기 대회 페이지를 연다  (주소가 /contests/<id>)
//  3) F12 → Console 에 이 파일 내용을 통째로 붙여넣고 엔터
//
// 모든 줄이 「막힘: …」 으로 나와야 하고, 그 문구가 서로 달라야 한다.
// (문구가 전부 같으면 검증이 아니라 다른 관문에서 막힌 것이다)

(async () => {
  const id = location.pathname.split('/')[2];
  if (!id) {
    console.error('대회 페이지에서 실행하세요. 주소가 /contests/<id> 여야 합니다.');
    return;
  }
  console.log('대상 대회:', id);

  const cases = [
    ['H19a 정답 번호를 9 로',      `/api/contests/${id}/questions`, { body: '시험용 문항입니다', choices: ['1','2','3','4'], correct_choice: 9 }],
    ['H19b 정답 번호를 0 으로',    `/api/contests/${id}/questions`, { body: '시험용 문항입니다', choices: ['1','2','3','4'], correct_choice: 0 }],
    ['H19c 선택지를 2개만',        `/api/contests/${id}/questions`, { body: '시험용 문항입니다', choices: ['1','2'], correct_choice: 1 }],
    ['H19d 본문이 비어 있음',      `/api/contests/${id}/questions`, { body: '   ', choices: ['1','2','3','4'], correct_choice: 1 }],
    ['H19e 선택지 하나가 비어 있음', `/api/contests/${id}/questions`, { body: '시험용 문항입니다', choices: ['1','','3','4'], correct_choice: 1 }],
    ['H19f 역할이 엉뚱한 값',      '/api/role',                     { display_name: '시험', role: 'admin' }],
    ['H19g 이름이 비어 있음',      '/api/role',                     { display_name: '', role: 'setter' }],
    ['H19h 이름이 너무 김(50자)',   '/api/role',                     { display_name: '가'.repeat(50), role: 'setter' }],
    ['H19i 종료가 시작보다 빠름',   '/api/contests',                 { title: '거꾸로 대회', starts_at: '2026-12-20T11:00', ends_at: '2026-12-20T10:00' }],
    ['H19j 대회 길이가 3분',       '/api/contests',                 { title: '너무 짧은 대회', starts_at: '2026-12-20T10:00', ends_at: '2026-12-20T10:03' }],
    ['H19k 대회 길이가 30시간',     '/api/contests',                 { title: '너무 긴 대회', starts_at: '2026-12-20T10:00', ends_at: '2026-12-21T16:00' }],
    ['H19l 제목이 비어 있음',      '/api/contests',                 { title: '   ', starts_at: '2026-12-20T10:00', ends_at: '2026-12-20T11:00' }],
  ];

  const rows = [];
  for (const [name, path, payload] of cases) {
    let out;
    try {
      const r = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const t = await r.text();
      out = { 항목: name, HTTP: r.status, 응답: t.slice(0, 120) };
    } catch (e) {
      out = { 항목: name, HTTP: '오류', 응답: String(e).slice(0, 120) };
    }
    rows.push(out);
  }

  console.table(rows);

  const 통과 = rows.filter(r => r.응답.includes('막힘')).length;
  const 문구종류 = new Set(rows.map(r => r.응답)).size;
  console.log(`막힘 ${통과}/${rows.length} · 서로 다른 문구 ${문구종류}가지`);
  if (통과 === rows.length && 문구종류 > 1) {
    console.log('%cH19 통과 — 입력마다 다른 이유로 거절되었습니다.', 'color:green;font-weight:bold');
  } else if (문구종류 === 1) {
    console.log('%c주의 — 문구가 전부 같습니다. 검증이 아니라 다른 관문에서 막혔을 수 있습니다.', 'color:orange;font-weight:bold');
  } else {
    console.log('%c확인 필요 — 막히지 않은 입력이 있습니다.', 'color:red;font-weight:bold');
  }
})();
