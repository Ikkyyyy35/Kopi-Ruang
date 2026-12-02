'use client';

import { useState, type FormEvent } from 'react';
import '@/app/styles/auth.css';
import { BrandCupIcon } from '@/components/Icons';
import HelpWidget from '@/components/HelpWidget';
import type { PublicUser, UserRole } from '@/lib/types';
import { isValidEmail, normalizeEmail } from '@/lib/format';

function getRolePath(role?: UserRole): string {
  if (role === 'Admin') return '/admin';
  if (role === 'Kasir') return '/kasir';
  if (role === 'Pelanggan') return '/pelanggan';
  return '/dashboard';
}

function getPasswordStrength(val: string): { width: string; backgroundColor: string } {
  let score = 0;
  if (val.length >= 6) score += 1;
  if (val.length >= 10) score += 1;
  if (/[A-Z]/.test(val) && /[0-9]/.test(val)) score += 1;
  if (/[^A-Za-z0-9]/.test(val)) score += 1;

  const widths = ['0%', '30%', '55%', '80%', '100%'];
  const colors = ['transparent', '#d9534f', '#e09b3d', '#82a853', '#2e7d4f'];
  const idx = val.length === 0 ? 0 : Math.max(1, score);
  return { width: widths[idx], backgroundColor: colors[idx] };
}

interface AuthResponse {
  ok: boolean;
  message?: string;
  user?: PublicUser;
}

export default function AuthClient() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [alert, setAlert] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  const [regRole, setRegRole] = useState<UserRole>('Pelanggan');
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regLoading, setRegLoading] = useState(false);

  function switchMode(nextMode: 'login' | 'register', preserveAlert = false) {
    if (!preserveAlert) setAlert(null);
    setMode(nextMode);
  }

  async function handleLoginSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAlert(null);

    const identifier = normalizeEmail(loginIdentifier);
    if (!identifier || !loginPassword) {
      setAlert({ type: 'error', message: 'Silakan masukkan username atau email dan password Anda.' });
      return;
    }

    setLoginLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password: loginPassword }),
      });
      const data = (await res.json()) as AuthResponse;

      if (!res.ok || !data.ok) {
        setAlert({ type: 'error', message: data.message || 'Gagal masuk ke sistem.' });
        setLoginLoading(false);
        return;
      }

      setAlert({ type: 'success', message: data.message || 'Berhasil masuk! Mengalihkan...' });
      setTimeout(() => {
        window.location.assign(getRolePath(data.user?.role));
      }, 450);
    } catch {
      setAlert({ type: 'error', message: 'Tidak dapat terhubung ke server. Coba lagi.' });
      setLoginLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAlert(null);

    const name = regName.trim();
    const username = regUsername.trim().toLowerCase();
    const email = normalizeEmail(regEmail);

    if (name.length < 2) {
      setAlert({ type: 'error', message: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
      setAlert({
        type: 'error',
        message: 'Username harus 3–24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).',
      });
      return;
    }
    if (!email) {
      setAlert({ type: 'error', message: 'Email wajib diisi.' });
      return;
    }
    if (!isValidEmail(email)) {
      setAlert({ type: 'error', message: 'Format email tidak valid.' });
      return;
    }
    if (regPassword.length < 6) {
      setAlert({ type: 'error', message: 'Password minimal 6 karakter.' });
      return;
    }
    if (regPassword !== regConfirm) {
      setAlert({ type: 'error', message: 'Konfirmasi password tidak cocok.' });
      return;
    }

    setRegLoading(true);
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: regRole,
          name,
          username,
          email,
          password: regPassword,
          confirmPassword: regConfirm,
        }),
      });
      const data = (await res.json()) as AuthResponse;

      if (!res.ok || !data.ok) {
        setAlert({ type: 'error', message: data.message || 'Gagal membuat akun.' });
        setRegLoading(false);
        return;
      }

      setRegLoading(false);
      setRegRole('Pelanggan');
      setRegName('');
      setRegUsername('');
      setRegEmail('');
      setRegPassword('');
      setRegConfirm('');
      switchMode('login', true);
      setLoginIdentifier(data.user?.username || username);
      setLoginPassword('');
      setAlert({ type: 'success', message: data.message || 'Akun berhasil dibuat! Silakan masuk.' });
    } catch {
      setAlert({ type: 'error', message: 'Tidak dapat terhubung ke server. Coba lagi.' });
      setRegLoading(false);
    }
  }

  const strength = getPasswordStrength(regPassword);
  const roles: UserRole[] = ['Pelanggan', 'Kasir', 'Admin'];

  return (
    <div className="auth-layout">
      <aside className="brand-panel">
        <div className="brand-rings" aria-hidden="true">
          <span className="ring ring-1" />
          <span className="ring ring-2" />
          <span className="ring ring-3" />
        </div>
        <div className="brand-glow" aria-hidden="true" />

        <header className="brand-header">
          <div className="brand-logo" aria-hidden="true">
            <BrandCupIcon />
          </div>
          <div className="brand-title-wrap">
            <span className="brand-name">Kopi Ruang</span>
            <span className="brand-sub">Sistem Pemesanan</span>
          </div>
        </header>

        <div className="brand-hero">
          <p className="hero-eyebrow">SISTEM PEMESANAN KAFE</p>
          <h1 className="hero-title">
            Operasional kafe,
            <br />
            lebih sederhana.
          </h1>
          <p className="hero-desc">
            Kelola pesanan, pembayaran, dan laporan dalam satu tempat.
          </p>

          <div className="hero-highlights" aria-label="Keunggulan sistem">
            <span className="highlight-pill">
              <i className="dot" />
              Pesanan Cepat
            </span>
            <span className="highlight-pill">
              <i className="dot" />
              Kasir Terintegrasi
            </span>
            <span className="highlight-pill">
              <i className="dot" />
              Laporan Harian
            </span>
          </div>
        </div>

        <footer className="brand-footer">
          <p className="brand-quote">&ldquo;Pelayanan cepat dimulai dari sistem yang tepat.&rdquo;</p>
        </footer>
      </aside>

      <main className="form-panel">
        <div className="form-container">
          <div className="mode-tabs" role="tablist" aria-label="Pilih mode autentikasi">
            <button
              type="button"
              className={`mode-tab ${mode === 'login' ? 'active' : ''}`}
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
            >
              Masuk
            </button>
            <button
              type="button"
              className={`mode-tab ${mode === 'register' ? 'active' : ''}`}
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
            >
              Buat Akun
            </button>
          </div>

          {alert && (
            <div className={`alert-box ${alert.type}`} role="alert" aria-live="polite">
              {alert.message}
            </div>
          )}

          {mode === 'login' ? (
            <section className="auth-section" role="tabpanel">
              <p className="form-eyebrow">SELAMAT DATANG</p>
              <h2 className="form-title">Masuk ke akun Anda</h2>
              <p className="form-subtitle">Masukkan username atau email dan password akun yang sudah Anda buat.</p>

              <form className="auth-form" onSubmit={handleLoginSubmit} noValidate>
                <div className="field-group">
                  <label htmlFor="login-identifier" className="field-label">Username atau Email</label>
                  <div className="input-wrap">
                    <input
                      type="text"
                      id="login-identifier"
                      name="identifier"
                      className="field-input"
                      placeholder="Masukkan username atau email"
                      autoComplete="username"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="login-password" className="field-label">Password</label>
                  <div className="input-wrap input-wrap-password">
                    <input
                      type={showLoginPw ? 'text' : 'password'}
                      id="login-password"
                      name="password"
                      className="field-input"
                      placeholder="Masukkan password"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="toggle-password"
                      aria-label={showLoginPw ? 'Sembunyikan password' : 'Lihat password'}
                      onClick={() => setShowLoginPw((v) => !v)}
                    >
                      {showLoginPw ? 'Tutup' : 'Lihat'}
                    </button>
                  </div>
                </div>

                <button type="submit" className="btn-primary" disabled={loginLoading}>
                  <span className="btn-text">Masuk ke Sistem</span>
                  {loginLoading && <span className="btn-spinner" aria-hidden="true" />}
                </button>
              </form>

              <div className="create-account-card">
                <div className="create-account-copy">
                  <span className="create-account-title">Belum punya akun?</span>
                  <span className="create-account-desc">
                    Buat akun baru sebagai Pelanggan, Kasir, atau Admin sesuai kebutuhan Anda.
                  </span>
                </div>
                <button type="button" className="btn-secondary" onClick={() => switchMode('register')}>
                  Buat Akun
                </button>
              </div>
            </section>
          ) : (
            <section className="auth-section" role="tabpanel">
              <p className="form-eyebrow">BUAT AKUN BARU</p>
              <h2 className="form-title">Buat akun Kopi Ruang</h2>
              <p className="form-subtitle">Pilih peran dan lengkapi data di bawah sesuai kebutuhan Anda.</p>

              <form className="auth-form" onSubmit={handleRegisterSubmit} noValidate>
                <div className="field-group">
                  <span className="field-label">Pilih Peran Akun</span>
                  <div className="role-selector" role="radiogroup" aria-label="Peran akun">
                    {roles.map((role) => (
                      <label key={role} className="role-option">
                        <input
                          type="radio"
                          name="role"
                          value={role}
                          checked={regRole === role}
                          onChange={() => setRegRole(role)}
                        />
                        <span className="role-box">{role}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="reg-name" className="field-label">Nama Lengkap</label>
                  <div className="input-wrap">
                    <input
                      type="text"
                      id="reg-name"
                      name="name"
                      className="field-input"
                      placeholder="Masukkan nama lengkap"
                      autoComplete="name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="reg-username" className="field-label">Username</label>
                  <div className="input-wrap">
                    <input
                      type="text"
                      id="reg-username"
                      name="username"
                      className="field-input"
                      placeholder="Contoh: rina.kopi"
                      autoComplete="username"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      required
                    />
                  </div>
                  <span className="field-hint">
                    3–24 karakter: huruf kecil, angka, titik, garis bawah, atau strip.
                  </span>
                </div>

                <div className="field-group">
                  <label htmlFor="reg-email" className="field-label">Email</label>
                  <div className="input-wrap">
                    <input
                      type="email"
                      id="reg-email"
                      name="email"
                      className="field-input"
                      placeholder="Contoh: rina@email.com"
                      autoComplete="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="reg-password" className="field-label">Password</label>
                  <div className="input-wrap input-wrap-password">
                    <input
                      type={showRegPw ? 'text' : 'password'}
                      id="reg-password"
                      name="password"
                      className="field-input"
                      placeholder="Minimal 6 karakter"
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="toggle-password"
                      aria-label={showRegPw ? 'Sembunyikan password' : 'Lihat password'}
                      onClick={() => setShowRegPw((v) => !v)}
                    >
                      {showRegPw ? 'Tutup' : 'Lihat'}
                    </button>
                  </div>
                  <div className="strength-bar" aria-hidden="true">
                    <span className="strength-fill" style={strength} />
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="reg-confirm" className="field-label">Konfirmasi Password</label>
                  <div className="input-wrap input-wrap-password">
                    <input
                      type={showRegConfirm ? 'text' : 'password'}
                      id="reg-confirm"
                      name="confirmPassword"
                      className="field-input"
                      placeholder="Ulangi password"
                      autoComplete="new-password"
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="toggle-password"
                      aria-label={showRegConfirm ? 'Sembunyikan password' : 'Lihat password'}
                      onClick={() => setShowRegConfirm((v) => !v)}
                    >
                      {showRegConfirm ? 'Tutup' : 'Lihat'}
                    </button>
                  </div>
                </div>

                <button type="submit" className="btn-primary" disabled={regLoading}>
                  <span className="btn-text">Buat Akun</span>
                  {regLoading && <span className="btn-spinner" aria-hidden="true" />}
                </button>
              </form>

              <p className="switch-hint">
                Sudah memiliki akun?{' '}
                <button type="button" className="link-btn" onClick={() => switchMode('login')}>
                  Masuk di sini
                </button>
              </p>
            </section>
          )}
        </div>

        <HelpWidget
          title="Panduan Akses"
          items={[
            { label: 'Buat Akun:', text: ' Pilih peran dan lengkapi nama, username, email, serta password Anda.' },
            { label: 'Masuk:', text: ' Gunakan username atau email beserta password dari akun yang telah dibuat.' },
            { label: 'Peran Akun:', text: ' Menentukan tampilan dan hak akses di sistem Kopi Ruang.' },
          ]}
        />
      </main>
    </div>
  );
}
