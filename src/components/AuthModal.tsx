import React, { useState } from 'react';
import { KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { DEDICATED_ACCOUNTS } from '../data/seedLibrary';

export function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    signInWithCredentials,
    registerMemberAccount,
  } = useLibrary();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (!authModalOpen) return null;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
    >
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              Ganti Akun Perpustakaan Stoik
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih atau masuk dengan akun Admin, Staff, maupun Member untuk beralih ke beranda sesuai peran.
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Tutup dialog ganti akun"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Pilih mode autentikasi"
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
          <div className="space-y-5">
            <form onSubmit={handleLoginSubmit} className="space-y-3" noValidate>
              <div>
                <label
                  htmlFor="auth-email-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Email Akun
                </label>
                <input
                  id="auth-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@stoik.id / staff@stoik.id / nadia@stoik.id"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Kata Sandi
                </label>
                <input
                  id="auth-password-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors"
              >
                Masuk dengan Kredensial
              </button>
            </form>

            {/* Dedicated Accounts Directory */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>Akun Khusus Terdaftar (Akses Sesuai Peran)</span>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                {DEDICATED_ACCOUNTS.map((acc) => (
                  <div
                    key={acc.uid}
                    className="p-3 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {acc.role.toUpperCase()} · {acc.displayName} ({acc.memberCode})
                      </p>
                      <p className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                        {acc.email} · {acc.password}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {acc.accessSummary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleQuickAccount(acc.email, acc.password)}
                      aria-label={`Masuk sebagai ${acc.role} ${acc.displayName}`}
                      className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      Masuk {acc.role.charAt(0).toUpperCase() + acc.role.slice(1)}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3" noValidate>
            <div>
              <label
                htmlFor="reg-name-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Nama Lengkap
              </label>
              <input
                id="reg-name-input"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Arga Mahendra"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Email Anggota
              </label>
              <input
                id="reg-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="arga@stoik.id"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Kata Sandi (Minimal 6 karakter)
              </label>
              <input
                id="reg-password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors"
            >
              Buat Akun Member
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
