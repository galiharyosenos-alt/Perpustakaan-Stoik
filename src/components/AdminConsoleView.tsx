import React, { useMemo, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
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
    updateMemberAccount,
  } = useLibrary();

  const [subTab, setSubTab] = useState<AdminSubTab>('catalog');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | TransactionType>('all');
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);

  const nowIso = new Date().toISOString();
  const metrics = useMemo(
    () => computeLibraryMetrics(books, loans, reservations, transactions, nowIso),
    [books, loans, reservations, transactions, nowIso]
  );

  const visibleBooks = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return books.filter((b) => {
      if (b.status === 'archived') return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
      );
    });
  }, [books, catalogSearch]);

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
            Kelola katalog buku, otorisasi data peminjam, dan pantau laporan transaksi perpustakaan secara real-time.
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
            { id: 'catalog', label: 'Manajemen Katalog' },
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Inventaris Katalog Buku
            </h2>
            <div className="w-full sm:w-72">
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
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Judul & Penulis</th>
                  <th className="py-2.5 pr-4 font-medium">ISBN</th>
                  <th className="py-2.5 pr-4 font-medium">Kategori</th>
                  <th className="py-2.5 pr-4 font-medium">Rak</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Tersedia / Total</th>
                  <th className="py-2.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {visibleBooks.map((book) => (
                  <tr key={book.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {book.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{book.author}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {book.isbn}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {book.category}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {book.shelfCode}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {book.availableCopies} / {book.totalCopies}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(book)}
                        aria-label={`Edit ${book.title}`}
                        className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => archiveBook(book.id)}
                        aria-label={`Arsipkan ${book.title}`}
                        className="px-2.5 py-1 text-xs font-medium rounded-md border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        Arsipkan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: Borrower / Member Data */}
      {subTab === 'borrowers' && (
        <section
          aria-label="Manajemen data peminjam"
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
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
