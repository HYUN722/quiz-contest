// 작성일: 2026-12-08 03:00 (KST)
// 공고 2.6.9항: build-sha 와 submitter 는 로그인하지 않은 첫 화면에도 보여야 한다.

const SHA = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7);

export default function Footer() {
  return (
    <footer className="footer">
      <span data-testid="build-sha">{SHA || 'local'}</span>
      <span data-testid="submitter">1975 정수현</span>
    </footer>
  );
}
