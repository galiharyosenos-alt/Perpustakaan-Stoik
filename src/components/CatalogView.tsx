import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { BOOK_CATEGORIES, HERO_LIBRARY_IMAGE } from '../data/seedLibrary';
import type { Book } from '../types/library';
import { computeLibraryMetrics } from '../utils/libraryRules';
import { BookDetailModal } from './BookDetailModal';

export function CatalogView() {
  const {
    books,
    loans,
    reservations,
    transactions,
    currentUser,
    borrowBook,
    reserveBook,
    isLoadingData,
    isCloudMode,
    seedCatalogToCloud,
  } = useLibrary();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'out_of_stock'>('all');
  const [detailBook, setDetailBook] = useState<Book | null>(null);
  const [busyBookId, setBusyBookId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const nowIso = new Date().toISOString();
  const metrics = useMemo(
    () => computeLibraryMetrics(books, loans, reservations, transactions, nowIso),
    [books, loans, reservations, transactions, nowIso]
  );

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (book.status === 'archived') return false;
      if (selectedCategory !== 'Semua' && book.category !== selectedCategory) return false;
      if (availabilityFilter === 'available' && book.availableCopies < 1) return false;
      if (availabilityFilter === 'out_of_stock' && book.availableCopies > 0) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.isbn.toLowerCase().includes(q) ||
        book.category.toLowerCase().includes(q)
      );
    });
  }, [books, searchQuery, selectedCategory, availabilityFilter]);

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
              Literasi Digital · Sirkulasi Terintegrasi
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance] max-w-2xl">
              Akses pengetahuan dengan ketenangan, keteraturan, dan transparansi inventaris.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Pinjam koleksi filsafat Stoik, sastra klasik, dan literatur produktivitas secara daring. Setiap peminjaman, reservasi, dan pengembalian tersinkronisasi langsung dengan stok rak.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={scrollToCatalog}
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors whitespace-nowrap"
            >
              Jelajahi Katalog Buku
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

      {/* Search & Filter Toolbar */}
      <section aria-label="Pencarian dan filter katalog" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="catalog-search-input" className="sr-only">
              Cari buku berdasarkan judul, penulis, atau ISBN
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
              placeholder="Cari judul, penulis, atau ISBN..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            />
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="availability-filter-select" className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Ketersediaan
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

        {/* Category Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Filter kategori buku"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {BOOK_CATEGORIES.map((category) => {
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
          {currentUser.role === 'admin' && (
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
            Ubah kata kunci pencarian atau pilih kategori lain untuk melihat koleksi tersedia.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('Semua');
              setAvailabilityFilter('all');
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Atur Ulang Filter
          </button>
        </div>
      ) : (
        <section aria-label="Daftar koleksi buku" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredBooks.map((book) => {
            const isBorrowedByMe = loans.some(
              (l) => l.bookId === book.id && l.memberId === currentUser.uid && l.status !== 'returned'
            );
            const isReservedByMe = reservations.some(
              (r) =>
                r.bookId === book.id &&
                r.memberId === currentUser.uid &&
                (r.status === 'waiting' || r.status === 'ready')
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

                  <div className="p-4 space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {book.category} · Rak {book.shelfCode} · {book.publishYear}
                    </p>
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 min-h-[2.75rem]">
                      {book.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {book.author}
                    </p>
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
                      onClick={() => setDetailBook(book)}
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

      <BookDetailModal book={detailBook} onClose={() => setDetailBook(null)} />
    </div>
  );
}
