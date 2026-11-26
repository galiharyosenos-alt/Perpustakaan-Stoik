import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Plus } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { BOOK_CATEGORIES } from '../data/seedLibrary';
import type { Book, MemberStatus, TransactionType, UserRole } from '../types/library';
import {
  computeLibraryMetrics,
  formatRupiah,
  formatShortDateId,
  transactionsToCsv,
} from '../utils/libraryRules';
import { BookFormModal } from './BookFormModal';

type AdminSubTab = 'catalog' | 'borrowers' | 'reports';

const TX_TYPE_LABELS: Record<TransactionType, string> = {
  borrow: 'Peminjaman',
  reserve: 'Reservasi',
  return: 'Pengembalian',
  fine_paid: 'Pelunasan Denda',
  catalog_add: 'Tambah Katalog',
  catalog_update: 'Edit Inventaris',
};

export function AdminConsoleView() {
  const {
    books,
    users,
    loans,
    reservations,
    transactions,
    addBook,
    updateBook,
    archiveBook,
    restoreBook,
    deleteBook,
    updateMemberAccount,
    createAccountByAdmin,
  } = useLibrary();

  const [newAccName, setNewAccName] = useState('');
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [newAccRole, setNewAccRole] = useState<UserRole>('member');
  const [newAccError, setNewAccError] = useState<string | null>(null);

  const [subTab, setSubTab] = useState<AdminSubTab>('catalog');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>('Semua');
  const [catalogStatusFilter, setCatalogStatusFilter] = useState<'active' | 'archived' | 'all'>(
    'active'
  );
  const [confirmDeleteBookId, setConfirmDeleteBookId] = useState<string | null>(null);
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | TransactionType>('all');
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);

  const nowIso = new Date().toISOString();
  const metrics = useMemo(
    () => computeLibraryMetrics(books, loans, reservations, transactions, nowIso),
    [books, loans, reservations, transactions, nowIso]
  );

  const allCollections = useMemo(() => {
    const base = BOOK_CATEGORIES.filter((c) => c !== 'Semua');
    const fromBooks = books.map((b) => b.category).filter(Boolean);
    return ['Semua', ...Array.from(new Set([...base, ...fromBooks]))];
  }, [books]);

  const archivedCount = useMemo(
    () => books.filter((b) => b.status === 'archived').length,
    [books]
  );

  const visibleBooks = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return books.filter((b) => {
      if (catalogStatusFilter === 'active' && b.status === 'archived') return false;
      if (catalogStatusFilter === 'archived' && b.status !== 'archived') return false;
      if (catalogCategoryFilter !== 'Semua' && b.category !== catalogCategoryFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.callNumber.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.synopsis.toLowerCase().includes(q) ||
        b.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [books, catalogCategoryFilter, catalogSearch, catalogStatusFilter]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => (txTypeFilter === 'all' ? true : tx.type === txTypeFilter));
  }, [transactions, txTypeFilter]);

  const handleOpenAdd = () => {
    setEditingBook(null);
    setIsBookModalOpen(true);
  };

  const handleOpenEdit = (book: Book) => {
    setEditingBook(book);
    setIsBookModalOpen(true);
  };

  const handleDeleteConfirmed = async (bookId: string) => {
    await deleteBook(bookId);
    setConfirmDeleteBookId(null);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setNewAccError(null);
    const res = createAccountByAdmin(newAccName, newAccEmail, newAccPassword, newAccRole);
    if (!res.ok) {
      setNewAccError(res.error || 'Gagal membuat akun baru.');
      return;
    }
    setNewAccName('');
    setNewAccEmail('');
    setNewAccPassword('');
    setNewAccRole('member');
  };

  const handleDownloadCsv = () => {
    const csv = transactionsToCsv(filteredTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-transaksi-perpustakaan-stoik-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Konsol Admin · Inventaris & Laporan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Kelola koleksi buku lengkap (tambah, edit gambar & deskripsi, arsip/pulihkan, hapus), data peminjam, dan laporan transaksi real-time.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Buku
        </button>
      </div>

      {/* Real-Time KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Judul & Stok Fisik</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {metrics.totalTitles}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
              {' '}
              ({metrics.totalCopies} eks)
            </span>
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Peminjaman Aktif</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {metrics.borrowedCopies}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Transaksi Tercatat</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-teal-700 dark:text-teal-400">
            {metrics.totalTransactions}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Denda Terkumpul</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatRupiah(metrics.collectedFines)}
          </p>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div
        role="tablist"
        aria-label="Bagian Konsol Admin"
        className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto"
      >
        {(
          [
            { id: 'catalog', label: 'Manajemen Katalog (CRUD)' },
            { id: 'borrowers', label: 'Data Peminjam' },
            { id: 'reports', label: 'Laporan Transaksi Real-Time' },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-slate-900 text-white dark:bg-teal-600 dark:text-white'
                  : 'bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Catalog Management */}
      {subTab === 'catalog' && (
        <section
          aria-label="Manajemen katalog dan inventaris"
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Inventaris & Koleksi Katalog Buku
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Menampilkan {visibleBooks.length} buku ({archivedCount} diarsipkan). Klik Edit untuk mengganti gambar sampul, deskripsi, atau koleksi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-full sm:w-56">
                <label htmlFor="admin-catalog-search" className="sr-only">
                  Cari katalog admin
                </label>
                <input
                  id="admin-catalog-search"
                  type="search"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Cari judul, penulis, ISBN..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <select
                aria-label="Filter koleksi admin"
                value={catalogCategoryFilter}
                onChange={(e) => setCatalogCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {allCollections.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'Semua' ? 'Semua Koleksi' : cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter status arsip admin"
                value={catalogStatusFilter}
                onChange={(e) =>
                  setCatalogStatusFilter(e.target.value as 'active' | 'archived' | 'all')
                }
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="active">Koleksi Aktif</option>
                <option value="archived">Diarsipkan ({archivedCount})</option>
                <option value="all">Semua Status</option>
              </select>
            </div>
          </div>

          {visibleBooks.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Tidak ada koleksi buku pada filter ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Sampul & Deskripsi Koleksi</th>
                    <th className="py-2.5 pr-4 font-medium">ISBN / No. Panggil</th>
                    <th className="py-2.5 pr-4 font-medium">Koleksi & Status</th>
                    <th className="py-2.5 pr-4 font-medium">Rak</th>
                    <th className="py-2.5 pr-4 text-right font-medium">Tersedia / Total</th>
                    <th className="py-2.5 text-right font-medium">Aksi CRUD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visibleBooks.map((book) => {
                    const isConfirmingDelete = confirmDeleteBookId === book.id;
                    return (
                      <tr key={book.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 align-top">
                        <td className="py-3 pr-4">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-14 rounded overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                              {book.coverUrl ? (
                                <img
                                  src={book.coverUrl}
                                  alt={`Sampul ${book.title}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <BookOpen className="w-4 h-4 text-slate-400" aria-hidden="true" />
                              )}
                            </div>
                            <div className="min-w-0 max-w-xs">
                              <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {book.title}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                                {book.author} · {book.publishYear}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {book.synopsis}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div>{book.isbn}</div>
                          <div className="text-slate-400 dark:text-slate-500">{book.callNumber}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap">
                          <div className="text-slate-800 dark:text-slate-200 font-medium">
                            {book.category}
                          </div>
                          <div
                            className={`text-[11px] font-medium mt-0.5 ${
                              book.status === 'archived'
                                ? 'text-slate-500 dark:text-slate-400'
                                : book.availableCopies > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {book.status === 'archived'
                              ? 'Diarsipkan'
                              : book.availableCopies > 0
                                ? 'Tersedia'
                                : 'Stok Habis'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {book.shelfCode}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {book.availableCopies} / {book.totalCopies}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(book)}
                              aria-label={`Edit ${book.title}`}
                              className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Edit
                            </button>

                            {book.status === 'archived' ? (
                              <button
                                type="button"
                                onClick={() => restoreBook(book.id)}
                                aria-label={`Pulihkan ${book.title}`}
                                className="px-2.5 py-1 text-xs font-medium rounded-md border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/30"
                              >
                                Pulihkan
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => archiveBook(book.id)}
                                aria-label={`Arsipkan ${book.title}`}
                                className="px-2.5 py-1 text-xs font-medium rounded-md border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                              >
                                Arsipkan
                              </button>
                            )}

                            {isConfirmingDelete ? (
                              <div className="inline-flex items-center gap-1 ml-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteConfirmed(book.id)}
                                  aria-label={`Konfirmasi hapus ${book.title}`}
                                  className="px-2 py-1 text-xs font-semibold rounded-md bg-red-700 hover:bg-red-800 text-white"
                                >
                                  Ya, Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteBookId(null)}
                                  className="px-2 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBookId(book.id)}
                                aria-label={`Hapus ${book.title}`}
                                className="px-2.5 py-1 text-xs font-medium rounded-md border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Borrower / Member Data & Account Management */}
      {subTab === 'borrowers' && (
        <section
          aria-label="Manajemen data peminjam"
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
        >
          <div className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Tambah Akun Peran Baru (Admin / Staff / Member)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Buat akun khusus sesuai peran sehingga pengguna dapat masuk lewat halaman login awal.
              </p>
            </div>

            {newAccError && (
              <div
                role="alert"
                className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-lg px-3 py-2"
              >
                {newAccError}
              </div>
            )}

            <form onSubmit={handleCreateAccount} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label htmlFor="admin-new-acc-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="admin-new-acc-name"
                  type="text"
                  required
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  placeholder="Contoh: Raka Pradipta"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="admin-new-acc-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email Akun
                </label>
                <input
                  id="admin-new-acc-email"
                  type="email"
                  required
                  value={newAccEmail}
                  onChange={(e) => setNewAccEmail(e.target.value)}
                  placeholder="raka@stoik.id"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="admin-new-acc-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kata Sandi (Min. 6)
                </label>
                <input
                  id="admin-new-acc-password"
                  type="password"
                  required
                  minLength={6}
                  value={newAccPassword}
                  onChange={(e) => setNewAccPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="admin-new-acc-role" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Peran Akses
                </label>
                <select
                  id="admin-new-acc-role"
                  value={newAccRole}
                  onChange={(e) => setNewAccRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="member">Member</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white whitespace-nowrap"
              >
                Buat Akun Baru
              </button>
            </form>
          </div>

          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Data Peminjam & Otorisasi Akun
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Kode Anggota</th>
                  <th className="py-2.5 pr-4 font-medium">Nama & Email</th>
                  <th className="py-2.5 pr-4 font-medium">Peran</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Pinjaman Aktif</th>
                  <th className="py-2.5 text-right font-medium">Denda Berjalan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {users.map((user) => {
                  const activeCount = loans.filter(
                    (l) => l.memberId === user.uid && l.status !== 'returned'
                  ).length;
                  const unpaidTotal = loans
                    .filter((l) => l.memberId === user.uid && l.status === 'returned' && !l.finePaid)
                    .reduce((acc, l) => acc + l.fineAmount, 0);

                  return (
                    <tr key={user.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 pr-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {user.memberCode}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {user.displayName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{user.email}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <label htmlFor={`role-${user.uid}`} className="sr-only">
                          Peran {user.displayName}
                        </label>
                        <select
                          id={`role-${user.uid}`}
                          value={user.role}
                          onChange={(e) =>
                            updateMemberAccount(user.uid, e.target.value as UserRole, user.status)
                          }
                          className="px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          <option value="member">Member</option>
                          <option value="staff">Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        <label htmlFor={`status-${user.uid}`} className="sr-only">
                          Status keanggotaan {user.displayName}
                        </label>
                        <select
                          id={`status-${user.uid}`}
                          value={user.status}
                          onChange={(e) =>
                            updateMemberAccount(user.uid, user.role, e.target.value as MemberStatus)
                          }
                          className="px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          <option value="active">Aktif</option>
                          <option value="suspended">Ditangguhkan</option>
                        </select>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {activeCount}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatRupiah(unpaidTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: Real-Time Transaction Reports */}
      {subTab === 'reports' && (
        <section
          aria-label="Laporan transaksi real-time"
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Laporan Transaksi Real-Time
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Menampilkan {filteredTransactions.length} aktivitas sirkulasi & inventaris terbaru.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="tx-filter-select" className="sr-only">
                Filter jenis transaksi
              </label>
              <select
                id="tx-filter-select"
                value={txTypeFilter}
                onChange={(e) => setTxTypeFilter(e.target.value as 'all' | TransactionType)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="all">Semua Aktivitas</option>
                <option value="borrow">Peminjaman</option>
                <option value="reserve">Reservasi</option>
                <option value="return">Pengembalian</option>
                <option value="fine_paid">Pelunasan Denda</option>
                <option value="catalog_add">Tambah Katalog</option>
                <option value="catalog_update">Edit Inventaris</option>
              </select>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Unduh Laporan CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Tanggal</th>
                  <th className="py-2.5 pr-4 font-medium">Jenis</th>
                  <th className="py-2.5 pr-4 font-medium">Judul Buku</th>
                  <th className="py-2.5 pr-4 font-medium">Peminjam / Aktor</th>
                  <th className="py-2.5 pr-4 font-medium">Catatan</th>
                  <th className="py-2.5 text-right font-medium">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatShortDateId(tx.createdAt)}
                    </td>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {TX_TYPE_LABELS[tx.type]}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {tx.bookTitle}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {tx.memberName && tx.memberName !== '-' ? tx.memberName : tx.actorName}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                      {tx.notes}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {tx.amount > 0 ? formatRupiah(tx.amount) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <BookFormModal
        isOpen={isBookModalOpen}
        editingBook={editingBook}
        onClose={() => setIsBookModalOpen(false)}
        onSubmit={async (input) => {
          if (editingBook) {
            return updateBook(editingBook.id, input);
          }
          return addBook(input);
        }}
      />
    </div>
  );
}
