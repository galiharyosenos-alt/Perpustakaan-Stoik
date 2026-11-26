import React from 'react';
import { Bell, Moon, RotateCcw, Sun, UserCheck } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import type { WorkspaceTab } from '../types/library';

const TAB_BREADCRUMBS: Record<WorkspaceTab, string> = {
  catalog: 'OPAC & Inventaris Digital',
  member: 'Ruang Member & Notifikasi',
  staff: 'Meja Staff · Validasi & Denda',
  admin: 'Konsol Admin · Katalog & Laporan',
};

const ROLE_DISPLAY: Record<string, string> = {
  admin: 'Admin',
  staff: 'Staff',
  member: 'Member',
};

export function WorkspaceToolbar() {
  const {
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    isCloudMode,
    isAuthenticated,
    currentUser,
    openAuthModal,
    unreadNotificationCount,
    resetLocalDemo,
    feedback,
    clearFeedback,
  } = useLibrary();

  return (
    <div className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Contextual Breadcrumb & Account Status */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {TAB_BREADCRUMBS[activeTab]}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          {isAuthenticated && currentUser ? (
            <>
              <span className="whitespace-nowrap">
                {ROLE_DISPLAY[currentUser.role] || currentUser.role}: {currentUser.displayName} ({currentUser.memberCode})
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">
                {isCloudMode ? 'Sinkronisasi Cloud Firestore' : 'Sesi Akun Lokal'}
              </span>
            </>
          ) : (
            <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">
              Mode Pengunjung OPAC (Belum Masuk)
            </span>
          )}
        </div>

        {/* Right: Account Switcher button, Notification shortcut, Theme toggle */}
        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated && currentUser ? (
            <button
              type="button"
              onClick={() => setActiveTab('member')}
              aria-label={`Notifikasi tenggat waktu (${unreadNotificationCount} belum dibaca)`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Notifikasi</span>
              <span className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                {unreadNotificationCount}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={openAuthModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isAuthenticated ? 'Ganti Akun' : 'Pilih Akun (Admin/Staff/Member)'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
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

          {!isCloudMode && (
            <button
              type="button"
              onClick={resetLocalDemo}
              aria-label="Atur ulang data simulasi lokal"
              title="Atur ulang data simulasi lokal"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`border-t px-4 sm:px-6 py-2.5 text-xs font-medium flex items-center justify-between gap-4 max-w-[1280px] mx-auto ${
            feedback.type === 'error'
              ? 'border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
              : feedback.type === 'success'
                ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={clearFeedback}
            aria-label="Tutup pesan status"
            className="underline hover:no-underline whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>
      )}
    </div>
  );
}
