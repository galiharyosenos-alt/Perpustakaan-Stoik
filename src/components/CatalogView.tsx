import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { BOOK_CATEGORIES, HERO_LIBRARY_IMAGE } from '../data/seedLibrary';
import type { Book, OpacSearchScope, OpacSortBy } from '../types/library';
import {
  computeLibraryMetrics,
  extractPopularThemes,
  searchOpacBooks,
} from '../utils/libraryRules';
import { applyDocumentSeo, buildSeoState } from '../utils/seo';
import { BookDetailModal } from './BookDetailModal';
import { BookFormModal } from './BookFormModal';

const VALID_SCOPES: OpacSearchScope[] = ['all', 'title', 'author', 'keywords', 'identifier'];

function readInitialUrlParams() {
  if (typeof window === 'undefined') {
    return {
      q: '',
      scope: 'all' as OpacSearchScope,
      kategori: 'Semua',
      buku: '',
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawScope = params.get('scope') as OpacSearchScope | null;
  const rawCategory = params.get('kategori') || 'Semua';
  return {
    q: params.get('q') || '',
    scope: rawScope && VALID_SCOPES.includes(rawScope) ? rawScope : ('all' as OpacSearchScope),
    kategori: rawCategory.trim() || 'Semua',
    buku: params.get('buku') || '',
  };
}

export function CatalogView() {
  const {
    books,
    loans,
    reservations,
    transactions,
    currentUser,
    borrowBook,
    reserveBook,
    updateBook,
    isLoadingData,
    isCloudMode,
    seedCatalogToCloud,
  } = useLibrary();

  const initialParams = useMemo(() => readInitialUrlParams(), []);

  const [searchQuery, setSearchQuery] = useState(initialParams.q);
  const [searchScope, setSearchScope] = useState<OpacSearchScope>(initialParams.scope);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialParams.kategori);
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'out_of_stock'>(
    'all'
  );
  const [sortBy, setSortBy] = useState<OpacSortBy>('relevance');
  const [detailBookId, setDetailBookId] = useState<string | null>(null);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [pendingBookSlug, setPendingBookSlug] = useState<string>(initialParams.buku);
  const [busyBookId, setBusyBookId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const availableCategories = useMemo(() => {
    const activeCustomCategories = books
      .filter((b) => b.status !== 'archived' && b.category.trim())
      .map((b) => b.category.trim());
    return Array.from(new Set([...BOOK_CATEGORIES, ...activeCustomCategories]));
  }, [books]);

  useEffect(() => {
    if (!pendingBookSlug || books.length === 0) return;
    const match = books.find((b) => b.slug === pendingBookSlug || b.id === pendingBookSlug);
    if (match) {
      setDetailBookId(match.id);
    }
    setPendingBookSlug('');
  }, [books, pendingBookSlug]);

  const detailBook: Book | null = useMemo(
    () => (detailBookId ? books.find((b) => b.id === detailBookId) ?? null : null),
    [books, detailBookId]
  );

  const nowIso = new Date().toISOString();
  const metrics = useMemo(
    () => computeLibraryMetrics(books, loans, reservations, transactions, nowIso),
    [books, loans, reservations, transactions, nowIso]
  );

  const popularThemes = useMemo(() => extractPopularThemes(books, 8), [books]);

  const filteredBooks = useMemo(
    () =>
      searchOpacBooks(books, {
        query: searchQuery,
        scope: searchScope,
        category: selectedCategory,
        availability: availabilityFilter,
        sortBy,
      }),
    [books, searchQuery, searchScope, selectedCategory, availabilityFilter, sortBy]
  );

  // Sync OPAC URL query parameters and live Schema.org / OpenGraph SEO metadata
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    }
    if (searchScope !== 'all') {
      params.set('scope', searchScope);
    }
    if (selectedCategory !== 'Semua') {
      params.set('kategori', selectedCategory);
    }
    if (detailBook) {
      params.set('buku', detailBook.slug);
    }

    const nextSearch = params.toString() ? `?${params.toString()}` : '';
    const nextUrl = `${window.location.pathname}${nextSearch}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }

    const seoState = buildSeoState({
      query: searchQuery,
      category: selectedCategory,
      selectedBook: detailBook,
      matchedBooks: filteredBooks,
      originUrl: window.location.origin,
      pathname: window.location.pathname,
      search: nextSearch,
    });
    applyDocumentSeo(seoState);
  }, [detailBook, filteredBooks, searchQuery, searchScope, selectedCategory]);

  const handleQuickBorrow = async (bookId: string) => {
    setBusyBookId(bookId);
    await borrowBook(bookId, 7);
    setBusyBookId(null);
  };

  const handleQuickReserve = async (bookId: string) => {
    setBusyBookId(bookId);
    await reserveBook(bookId);
    setBusyBookId(null);
  };

  const handleSelectTheme = (themeKeyword: string) => {
    const isSame = searchQuery.trim().toLowerCase() === themeKeyword.toLowerCase();
    if (isSame) {
      setSearchQuery('');
      setSearchScope('all');
    } else {
      setSearchScope('keywords');
      setSearchQuery(themeKeyword);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSearchScope('all');
    setSelectedCategory('Semua');
    setAvailabilityFilter('all');
    setSortBy('relevance');
  };

  const scrollToCatalog = () => {
    searchInputRef.current?.focus();
    searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="space-y-10">
      {/* Architectural Hero Split */}
      <section
        aria-label="Pengantar Perpustakaan Stoik"
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
      >
        <div className="lg:col-span-7 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-teal-800 dark:text-teal-400">
              OPAC Terindeks SEO · Sirkulasi Terintegrasi
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance] max-w-2xl">
              Akses pengetahuan dengan ketenangan, keteraturan, dan transparansi inventaris.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Telusuri katalog publik (OPAC) berdasarkan judul buku, nama penulis, atau kata kunci tema. Setiap peminjaman, reservasi, dan pengembalian tersinkronisasi langsung dengan stok rak.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={scrollToCatalog}
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors whitespace-nowrap"
            >
              Jelajahi Katalog OPAC
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Durasi pinjam standar 7–14 hari · Denda keterlambatan Rp 2.000/hari
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 min-h-[240px]">
          <img
            src={HERO_LIBRARY_IMAGE}
            alt="Ruang baca minimalis Perpustakaan Stoik dengan pencahayaan alami"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Ringkasan inventaris perpustakaan" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Koleksi Judul Aktif</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {metrics.totalTitles}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Eksemplar Tersedia</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {metrics.availableCopies}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
              {' '}
              / {metrics.totalCopies}
            </span>
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Sedang Dipinjam</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {metrics.borrowedCopies}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Antrean Reservasi</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-400">
            {metrics.activeReservationsCount}
          </p>
        </div>
      </section>

      {/* OPAC Search & Filter Toolbar */}
      <section aria-label="Pencarian OPAC dan filter katalog" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
            <div className="relative flex-1 max-w-lg">
              <label htmlFor="catalog-search-input" className="sr-only">
                Cari OPAC berdasarkan judul buku, nama penulis, kata kunci tema, atau ISBN
              </label>
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="catalog-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, nama penulis (Seneca), atau tema (dikotomi kendali)..."
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="opac-scope-select" className="sr-only">
                Bidang pencarian OPAC
              </label>
              <select
                id="opac-scope-select"
                value={searchScope}
                onChange={(e) => setSearchScope(e.target.value as OpacSearchScope)}
                className="px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100"
              >
                <option value="all">Semua Bidang OPAC</option>
                <option value="title">Judul Buku</option>
                <option value="author">Nama Penulis</option>
                <option value="keywords">Kata Kunci Tema</option>
                <option value="identifier">ISBN / No. Panggil</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="opac-sort-select"
                className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
              >
                Urutkan
              </label>
              <select
                id="opac-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as OpacSortBy)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100"
              >
                <option value="relevance">Relevansi OPAC</option>
                <option value="title_asc">Judul A–Z</option>
                <option value="year_desc">Tahun Terbaru</option>
                <option value="available_desc">Stok Terbanyak</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="availability-filter-select"
                className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
              >
                Status
              </label>
              <select
                id="availability-filter-select"
                value={availabilityFilter}
                onChange={(e) =>
                  setAvailabilityFilter(e.target.value as 'all' | 'available' | 'out_of_stock')
                }
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100"
              >
                <option value="all">Semua Status</option>
                <option value="available">Tersedia Sekarang</option>
                <option value="out_of_stock">Stok Habis (Bisa Dipesan)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Filter kategori buku"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {availableCategories.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-teal-600 dark:text-white'
                    : 'bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Clickable OPAC Thematic Keywords */}
        {popularThemes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tema OPAC:
            </span>
            {popularThemes.map((kw) => {
              const active = searchQuery.trim().toLowerCase() === kw;
              return (
                <button
                  key={kw}
                  type="button"
                  onClick={() => handleSelectTheme(kw)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    active
                      ? 'bg-teal-700 text-white dark:bg-teal-600 font-semibold'
                      : 'bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-300'
                  }`}
                >
                  {kw}
                </button>
              );
            })}

            {(searchQuery || searchScope !== 'all' || selectedCategory !== 'Semua' || availabilityFilter !== 'all') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline ml-auto"
              >
                Atur Ulang Pencarian ({filteredBooks.length} hasil)
              </button>
            )}
          </div>
        )}
      </section>

      {/* Catalog Grid */}
      {isLoadingData ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" aria-label="Memuat katalog">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4 animate-pulse"
            >
              <div className="aspect-[3/4] rounded-lg bg-slate-200 dark:bg-slate-700" />
              <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700" />
            </div>
          ))}
        </div>
      ) : books.length === 0 && isCloudMode ? (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Katalog Cloud Masih Kosong
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Belum ada buku di basis data Firestore. Jika Anda masuk sebagai Admin, Anda dapat memuat katalog awal Perpustakaan Stoik.
          </p>
          {currentUser?.role === 'admin' && (
            <button
              type="button"
              onClick={seedCatalogToCloud}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white"
            >
              Muat Katalog Awal ke Cloud
            </button>
          )}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Tidak Ada Buku yang Cocok
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Ubah kata kunci pencarian, bidang OPAC, atau pilih kategori lain untuk melihat koleksi tersedia.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Atur Ulang Filter
          </button>
        </div>
      ) : (
        <section aria-label="Daftar koleksi buku OPAC" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredBooks.map((book) => {
            const isBorrowedByMe = Boolean(
              currentUser &&
                loans.some(
                  (l) => l.bookId === book.id && l.memberId === currentUser.uid && l.status !== 'returned'
                )
            );
            const isReservedByMe = Boolean(
              currentUser &&
                reservations.some(
                  (r) =>
                    r.bookId === book.id &&
                    r.memberId === currentUser.uid &&
                    (r.status === 'waiting' || r.status === 'ready')
                )
            );
            const isAvailable = book.availableCopies > 0;
            const isBusy = busyBookId === book.id;

            return (
              <article
                key={book.id}
                data-testid={`book-card-${book.id}`}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[3/4] bg-slate-100 dark:bg-slate-800 overflow-hidden border-b border-slate-200 dark:border-slate-800 flex items-center justify-center">
                    {book.coverUrl ? (
                      <img
                        src={book.coverUrl}
                        alt={`Sampul ${book.title}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BookOpen className="w-10 h-10 text-slate-400" aria-hidden="true" />
                    )}
                  </div>

                  <div className="p-4 space-y-1.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {book.category} · {book.callNumber} · Rak {book.shelfCode}
                    </p>
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 min-h-[2.75rem]">
                      {book.title}
                    </h2>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                      {book.author} · {book.publishYear}
                    </p>
                    {book.keywords.length > 0 && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {book.keywords.slice(0, 3).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 space-y-3 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-medium ${
                        isAvailable
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {isAvailable ? 'Tersedia' : 'Stok Habis'}
                    </span>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {book.availableCopies}/{book.totalCopies} eks
                      {book.reservedCopies > 0 ? ` · ${book.reservedCopies} antre` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailBookId(book.id)}
                      aria-label={`Lihat detail ${book.title}`}
                      className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      Detail
                    </button>

                    {isBorrowedByMe ? (
                      <span className="flex-1 text-center py-2 text-xs font-medium text-teal-700 dark:text-teal-400">
                        Sedang Dipinjam
                      </span>
                    ) : isAvailable ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickBorrow(book.id)}
                        aria-label={`Pinjam ${book.title}`}
                        className="flex-1 px-3 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        {isBusy ? 'Memproses...' : 'Pinjam Buku'}
                      </button>
                    ) : isReservedByMe ? (
                      <span className="flex-1 text-center py-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                        Dalam Antrean
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickReserve(book.id)}
                        aria-label={`Pesan ${book.title}`}
                        className="flex-1 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        {isBusy ? 'Memproses...' : 'Pesan Buku'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <BookDetailModal
        book={detailBook}
        onClose={() => setDetailBookId(null)}
        onSelectKeyword={(kw) => {
          setSearchScope('keywords');
          setSearchQuery(kw);
        }}
        onEditBook={(bookToEdit) => setEditingBook(bookToEdit)}
      />

      <BookFormModal
        isOpen={Boolean(editingBook)}
        editingBook={editingBook}
        onClose={() => setEditingBook(null)}
        onSubmit={async (input) => {
          if (!editingBook) return false;
          return updateBook(editingBook.id, input);
        }}
      />
    </div>
  );
}
