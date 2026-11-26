import React, { useState } from 'react';
import { KeyRound, Moon, ShieldCheck, Sun, UserPlus } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { DEDICATED_ACCOUNTS, HERO_LIBRARY_IMAGE } from '../data/seedLibrary';

const ROLE_DESCRIPTIONS: Record<string, string> = {
  admin: 'Akses Penuh (Semua Modul + CRUD Koleksi)',
  staff: 'Operasional Sirkulasi & Validasi Denda',
  member: 'Peminjaman, Reservasi & Pengingat Tenggat',
};

export function LoginPage() {
  const {
    theme,
    toggleTheme,
    signInWithCredentials,
    registerMemberAccount,
    feedback,
    clearFeedback,
  } = useLibrary();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = signInWithCredentials(email, password);
    if (!res.ok) {
      setFormError(res.error || 'Gagal masuk ke akun.');
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = registerMemberAccount(displayName, email, password);
    if (!res.ok) {
      setFormError(res.error || 'Pendaftaran akun gagal.');
    }
  };

  const handleQuickAccount = (accEmail: string, accPass: string) => {
    setFormError(null);
    setEmail(accEmail);
    setPassword(accPass);
    signInWithCredentials(accEmail, accPass);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* Minimal Header with Theme Toggle */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Perpustakaan Stoik
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mode Gelap</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mode Terang</span>
              </>
            )}
          </button>
        </div>
      </header>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 px-4 sm:px-6 py-2.5 text-xs font-medium flex items-center justify-between gap-4 max-w-[1280px] w-full mx-auto"
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={clearFeedback}
            className="underline hover:no-underline whitespace-nowrap"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Two-Column Architectural Login Layout */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Brand Philosophy & Role Preview */}
        <section aria-label="Pengantar sistem akun" className="lg:col-span-6 space-y-6">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-5">
            <p className="text-xs font-medium tracking-wide text-teal-800 dark:text-teal-400">
              Gerbang Masuk Terotorisasi · Beranda Personalisasi
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
              Masuk sesuai peran Anda untuk mengakses Perpustakaan Stoik.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Setiap akun terhubung ke beranda yang dipersonalisasi sesuai hak aksesnya: Admin memiliki seluruh kendali katalog dan sistem, Staff mengelola validasi pengembalian serta denda, dan Member menelusuri OPAC serta memantau tenggat pinjaman.
            </p>

            <div className="aspect-[16/9] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
              <img
                src={HERO_LIBRARY_IMAGE}
                alt="Ruang baca minimalis Perpustakaan Stoik"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Admin</p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Semua akses · CRUD Koleksi, Data Peminjam & Laporan
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Staff</p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  OPAC, Validasi Pengembalian & Pemantauan Denda
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Member</p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  OPAC, Pinjam/Pesan Buku & Notifikasi Tenggat
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Login & Registration Panel */}
        <section
          aria-label="Formulir masuk akun Perpustakaan Stoik"
          className="lg:col-span-6 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Masuk ke Perpustakaan Stoik
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gunakan kredensial akun atau pilih salah satu akun peran di bawah ini untuk langsung masuk ke Beranda.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Pilih masuk atau daftar akun"
            className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setFormError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              Masuk Akun
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setFormError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Daftar Member Baru
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-800 dark:text-red-200"
            >
              {formError}
            </div>
          )}

          {mode === 'login' ? (
            <div className="space-y-6">
              <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="login-email-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Email Akun
                  </label>
                  <input
                    id="login-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@stoik.id / staff@stoik.id / nadia@stoik.id"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Kata Sandi
                  </label>
                  <input
                    id="login-password-input"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors"
                >
                  Masuk ke Beranda
                </button>
              </form>

              <div className="pt-5 border-t border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>Akun Khusus Berdasarkan Peran (Klik untuk Langsung Masuk)</span>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                  {DEDICATED_ACCOUNTS.map((acc) => (
                    <div
                      key={acc.uid}
                      className="p-3.5 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {acc.role.toUpperCase()} · {acc.displayName} ({acc.memberCode})
                        </p>
                        <p className="text-xs text-teal-800 dark:text-teal-400 font-medium truncate">
                          {ROLE_DESCRIPTIONS[acc.role]}
                        </p>
                        <p className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                          {acc.email} · {acc.password}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {acc.accessSummary}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleQuickAccount(acc.email, acc.password)}
                        aria-label={`Masuk sebagai ${acc.role} ${acc.displayName}`}
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 self-start sm:self-center"
                      >
                        Masuk {acc.role.charAt(0).toUpperCase() + acc.role.slice(1)}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-reg-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="login-reg-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Arga Mahendra"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="login-reg-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Email Anggota
                </label>
                <input
                  id="login-reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="arga@stoik.id"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="login-reg-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Kata Sandi (Minimal 6 karakter)
                </label>
                <input
                  id="login-reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors"
              >
                Daftar & Masuk Beranda Member
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
