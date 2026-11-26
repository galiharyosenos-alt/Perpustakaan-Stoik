import React from 'react';
import { Bell, Moon, RotateCcw, Sun } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import type { UserRole, WorkspaceTab } from '../types/library';

const TAB_BREADCRUMBS: Record<WorkspaceTab, string> = {
  catalog: 'Katalog & Inventaris Digital',
  member: 'Ruang Member & Notifikasi',
  staff: 'Meja Staff · Validasi & Denda',
  admin: 'Konsol Admin · Katalog & Laporan',
};

const ROLE_TARGETS: { role: UserRole; label: string; tab: WorkspaceTab }[] = [
  { role: 'member', label: 'Member', tab: 'member' },
  { role: 'staff', label: 'Staff', tab: 'staff' },
  { role: 'admin', label: 'Admin', tab: 'admin' },
];

export function WorkspaceToolbar() {
  const {
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    isCloudMode,
    currentUser,
    previewRole,
    setPreviewRole,
    unreadNotificationCount,
    resetLocalDemo,
    feedback,
    clearFeedback,
  } = useLibrary();

  return (
    <div className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Contextual Breadcrumb & Account Identity */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {TAB_BREADCRUMBS[activeTab]}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="whitespace-nowrap">
            {currentUser.displayName} ({currentUser.memberCode})
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">
            {isCloudMode ? 'Sinkronisasi Cloud Aktif' : 'Mode Pratinjau Lokal'}
          </span>
        </div>

        {/* Right: Role perspective switcher (in local mode), Notification shortcut, Theme toggle */}
        <div className="flex flex-wrap items-center gap-2">
          {!isCloudMode && (
            <div
              role="group"
              aria-label="Simulasi peran pengguna"
              className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              {ROLE_TARGETS.map((item) => {
                const active = previewRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => {
                      setPreviewRole(item.role);
                      setActiveTab(item.tab);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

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
