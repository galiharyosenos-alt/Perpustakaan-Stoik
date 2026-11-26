/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Lock } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { TopBar } from './components/TopBar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { LoginPage } from './components/LoginPage';
import { PersonalizedHomeView } from './components/PersonalizedHomeView';
import { AuthModal } from './components/AuthModal';
import { CatalogView } from './components/CatalogView';
import { MemberPortalView } from './components/MemberPortalView';
import { StaffDashboardView } from './components/StaffDashboardView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { canAccessWorkspaceTab } from './utils/libraryRules';

function LibraryShell() {
  const { activeTab, isAuthenticated, currentUser, openAuthModal } = useLibrary();

  if (!isAuthenticated || !currentUser) {
    return <LoginPage />;
  }

  const hasAccess = canAccessWorkspaceTab(isAuthenticated, currentUser.role, activeTab);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <TopBar />
      <WorkspaceToolbar />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
        {!hasAccess ? (
          <section
            aria-label="Pembatasan akses akun"
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center max-w-lg mx-auto space-y-4"
          >
            <Lock className="w-8 h-8 text-teal-700 dark:text-teal-400 mx-auto" aria-hidden="true" />
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Akses Terbatas Sesuai Peran Akun
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Silakan masuk menggunakan akun Member, Staff, atau Admin yang memiliki otorisasi untuk membuka halaman ini.
            </p>
            <button
              type="button"
              onClick={openAuthModal}
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white"
            >
              Ganti Akun
            </button>
          </section>
        ) : (
          <>
            {activeTab === 'home' && <PersonalizedHomeView />}
            {activeTab === 'catalog' && <CatalogView />}
            {activeTab === 'member' && <MemberPortalView />}
            {activeTab === 'staff' && <StaffDashboardView />}
            {activeTab === 'admin' && <AdminConsoleView />}
          </>
        )}
      </main>

      <AuthModal />

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] py-6">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Perpustakaan Stoik · OPAC Literasi Digital & Inventaris Terintegrasi</span>
          <span>Akses tenang, terukur, dan transparan bagi seluruh pembaca.</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LibraryProvider>
        <LibraryShell />
      </LibraryProvider>
    </ErrorBoundary>
  );
}
