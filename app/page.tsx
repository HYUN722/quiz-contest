// 작성일: 2026-12-08 03:00 (KST)
// 첫 화면. 지금은 뼈대만 있고, 로그인 칸과 대회 목록은 다음 단계에서 넣는다.

export default function HomePage() {
  return (
    <>
      <h1>퀴즈 대회</h1>
      <p className="muted">출제자가 대회를 열고, 응시자가 제한 시간 안에 문항을 풉니다.</p>

      <div className="card">
        <p className="muted" style={{ margin: 0 }}>
          뼈대만 올라간 상태입니다. 로그인 칸과 대회 목록은 다음 단계에서 들어갑니다.
        </p>
      </div>
    </>
  );
}
