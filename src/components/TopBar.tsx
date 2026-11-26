import React, { useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import type { WorkspaceTab } from '../types/library';
import { canAccessWorkspaceTab } from '../utils/libraryRules';

const ALL_NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'home', label: 'Beranda' },
  { id: 'catalog', label: 'OPAC Katalog' },
  { id: 'member', label: 'Ruang Member' },
  { id: 'staff', label: 'Meja Staff' },
  { id: 'admin', label: 'Konsol Admin' },
];

export function TopBar() {
  const {
    activeTab,
    setActiveTab,
    isAuthenticated,
    currentUser,
    openAuthModal,
    signOutUser,
  } = useLibrary();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = useMemo(() => {
    return ALL_NAV_ITEMS.filter((item) =>
      canAccessWorkspaceTab(isAuthenticated, currentUser?.role ?? null, item.id)
    );
  }, [currentUser?.role, isAuthenticated]);

  const handleNavClick = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#beranda"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('home');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-md px-1"
        >
          Perpustakaan Stoik
        </a>

        {/* Zone 2: Role-filtered concise single-line nav links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6">
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-t ${
                  isActive
                    ? 'border-teal-700 text-slate-900 dark:border-teal-400 dark:text-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {isAuthenticated && currentUser ? (
            <button
              type="button"
              onClick={signOutUser}
              aria-label={`Keluar dari akun ${currentUser.displayName}`}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Keluar ({currentUser.displayName.split(' ')[0]})
            </button>
          ) : (
            <button
              type="button"
              onClick={openAuthModal}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Masuk Akun
            </button>
          )}

          {visibleNavItems.length > 1 && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && visibleNavItems.length > 1 && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-3 flex flex-col gap-1"
        >
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-100 dark:bg-slate-800 text-teal-800 dark:text-teal-300'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
