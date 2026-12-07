// 작성일: 2026-12-08 03:30 (KST)
// 자리만 잡아 둔 화면. 다음 단계에서 내용을 채운다.
export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <p className="muted"><a href={`/contests/${id}`}>← 대회 화면</a></p>
      <h1>준비 중</h1>
      <p className="muted">이 화면은 다음 단계에서 만듭니다.</p>
    </>
  );
}
