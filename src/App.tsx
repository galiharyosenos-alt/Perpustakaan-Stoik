/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { TopBar } from './components/TopBar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { CatalogView } from './components/CatalogView';
import { MemberPortalView } from './components/MemberPortalView';
import { StaffDashboardView } from './components/StaffDashboardView';
import { AdminConsoleView } from './components/AdminConsoleView';

function LibraryShell() {
  const { activeTab } = useLibrary();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <TopBar />
      <WorkspaceToolbar />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'catalog' && <CatalogView />}
        {activeTab === 'member' && <MemberPortalView />}
        {activeTab === 'staff' && <StaffDashboardView />}
        {activeTab === 'admin' && <AdminConsoleView />}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] py-6">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Perpustakaan Stoik · Sistem Literasi Digital & Inventaris Terintegrasi</span>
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
