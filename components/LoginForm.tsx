// 작성일: 2026-12-08 03:00 (KST)
// 공고 2.6.2항 로그인 표지
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setMessage(`로그인하지 못했습니다: ${error.message}`);
      return;
    }
    router.refresh();
  }

  async function onGithub() {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setMessage(`깃허브 로그인을 시작하지 못했습니다: ${error.message}`);
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>로그인</h2>

      <form onSubmit={onSubmit}>
        <label htmlFor="login-email">이메일</label>
        <input
          id="login-email"
          data-testid="login-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
        />

        <label htmlFor="login-password">비밀번호</label>
        <input
          id="login-password"
          data-testid="login-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />

        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button data-testid="login-submit" type="submit" disabled={busy}>
            로그인
          </button>
          <button data-testid="login-github" type="button" onClick={onGithub}>
            깃허브로 로그인
          </button>
        </div>
      </form>

      {message && <p className="muted" style={{ marginBottom: 0 }}>{message}</p>}
    </div>
  );
}
