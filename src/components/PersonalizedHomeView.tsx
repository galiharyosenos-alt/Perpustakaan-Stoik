import React, { useMemo } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  ClipboardCheck,
  FolderKanban,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  calculateLateFee,
  computeLibraryMetrics,
  deriveLoanDisplayStatus,
  formatRupiah,
  formatShortDateId,
} from '../utils/libraryRules';

export function PersonalizedHomeView() {
  const {
    currentUser,
    books,
    loans,
    reservations,
    transactions,
    memberNotifications,
    unreadNotificationCount,
    setActiveTab,
    borrowBook,
  } = useLibrary();

  const nowIso = new Date().toISOString();
  const metrics = useMemo(
    () => computeLibraryMetrics(books, loans, reservations, transactions, nowIso),
    [books, loans, reservations, transactions, nowIso]
  );

  if (!currentUser) return null;

  const isAdmin = currentUser.role === 'admin';
  const isStaff = currentUser.role === 'staff';

  const myActiveLoans = loans.filter(
    (l) => l.memberId === currentUser.uid && l.status !== 'returned'
  );
  const myReservations = reservations.filter(
    (r) => r.memberId === currentUser.uid && (r.status === 'waiting' || r.status === 'ready')
  );
  const staffPriorityLoans = loans
    .filter((l) => l.status !== 'returned')
    .sort((a, b) => {
      if (a.status === 'return_requested' && b.status !== 'return_requested') return -1;
      if (b.status === 'return_requested' && a.status !== 'return_requested') return 1;
      return a.dueAt.localeCompare(b.dueAt);
    })
    .slice(0, 4);

  const recommendedBooks = books
    .filter((b) => b.status === 'available' && b.availableCopies > 0)
    .slice(0, 4);

  const archivedBooksCount = books.filter((b) => b.status === 'archived').length;

  return (
    <div className="space-y-8">
      {/* Role-Personalized Welcome Banner */}
      <section
        aria-label="Sambutan beranda terpersonalisasi"
        className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
      >
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-teal-800 dark:text-teal-400">
            {isAdmin
              ? `Beranda Administrator · Akses Semua Modul (${currentUser.memberCode})`
              : isStaff
                ? `Beranda Petugas Sirkulasi · Meja Staff & OPAC (${currentUser.memberCode})`
                : `Beranda Anggota Perpustakaan · Literasi Personal (${currentUser.memberCode})`}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            {isAdmin
              ? `Selamat datang, ${currentUser.displayName}. Seluruh kendali perpustakaan aktif.`
              : isStaff
                ? `Selamat bertugas, ${currentUser.displayName}. Pantau pengembalian & denda hari ini.`
                : `Selamat membaca, ${currentUser.displayName}.`}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isAdmin
              ? 'Anda memiliki akses menyeluruh untuk mengelola katalog & gambar buku, menyunting deskripsi, mengatur hak akses akun, memvalidasi sirkulasi Staff, serta mengunduh laporan real-time.'
              : isStaff
                ? 'Fokus tugas Anda mencakup validasi pengembalian buku ke inventaris, pencatatan kondisi fisik buku, serta penyelesaian denda keterlambatan.'
                : 'Jelajahi koleksi OPAC terbaru, pantau tenggat waktu buku yang sedang dipinjam, dan kelola antrean pemesanan Anda.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white"
            >
              <span>Buka Konsol Admin</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {isStaff && (
            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white"
            >
              <span>Buka Meja Staff</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <span>Jelajahi OPAC Katalog</span>
          </button>
        </div>
      </section>

      {/* Role-Specific Content */}
      {isAdmin && (
        <>
          {/* Admin KPI Strip */}
          <section aria-label="Ringkasan eksekutif admin" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Koleksi Aktif & Arsip</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {metrics.totalTitles}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {' '}
                  ({archivedBooksCount} arsip)
                </span>
              </p>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pinjaman Berjalan</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {metrics.borrowedCopies}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Denda Terkumpul</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {formatRupiah(metrics.collectedFines)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Transaksi Real-Time</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-teal-700 dark:text-teal-400">
                {metrics.totalTransactions}
              </p>
            </div>
          </section>

          {/* Admin Full-Access Module Launcher */}
          <section aria-label="Semua modul akses admin" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className="text-left bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 hover:border-teal-600 dark:hover:border-teal-500 rounded-xl p-5 space-y-2 transition-colors"
            >
              <FolderKanban className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Konsol Admin (CRUD)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tambah, edit gambar sampul, ubah deskripsi, kelola akun & unduh laporan CSV.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className="text-left bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 hover:border-teal-600 dark:hover:border-teal-500 rounded-xl p-5 space-y-2 transition-colors"
            >
              <ClipboardCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Meja Staff ({metrics.returnRequestedCount} ajuan)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Validasi pengembalian buku anggota & pelunasan denda keterlambatan.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className="text-left bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 hover:border-teal-600 dark:hover:border-teal-500 rounded-xl p-5 space-y-2 transition-colors"
            >
              <BookOpen className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                OPAC Katalog & SEO
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cari berdasarkan penulis, judul, tema, atau edit koleksi langsung dari detail buku.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('member')}
              className="text-left bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 hover:border-teal-600 dark:hover:border-teal-500 rounded-xl p-5 space-y-2 transition-colors"
            >
              <UserCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ruang Member ({myActiveLoans.length} aktif)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pantau riwayat pinjaman pribadi, reservasi antrean, dan notifikasi tenggat.
              </p>
            </button>
          </section>

          {/* Latest Transactions Summary for Admin */}
          <section
            aria-label="Aktivitas terbaru perpustakaan"
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Aktivitas Sirkulasi & Inventaris Terbaru
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Lihat Semua Laporan
              </button>
            </div>

            <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {transactions.slice(0, 5).map((tx) => (
                <li key={tx.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {tx.bookTitle} · <span className="text-slate-500 dark:text-slate-400 font-normal">{tx.actorName}</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{tx.notes}</p>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {formatShortDateId(tx.createdAt)}
                    {tx.amount > 0 ? ` · ${formatRupiah(tx.amount)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {isStaff && (
        <>
          {/* Staff KPI Strip */}
          <section aria-label="Ringkasan operasional staff" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Ajuan Pengembalian</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-400">
                {metrics.returnRequestedCount}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pinjaman Terlambat</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-red-700 dark:text-red-400">
                {metrics.overdueCount}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Denda Belum Lunas</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {formatRupiah(metrics.unpaidFines)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Antrean Reservasi</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-teal-700 dark:text-teal-400">
                {metrics.activeReservationsCount}
              </p>
            </div>
          </section>

          {/* Staff Priority Queue Preview */}
          <section
            aria-label="Antrean validasi prioritas staff"
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Prioritas Validasi Pengembalian & Jatuh Tempo
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('staff')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Proses di Meja Staff
              </button>
            </div>

            {staffPriorityLoans.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                Semua pinjaman telah divalidasi kembali ke inventaris.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {staffPriorityLoans.map((loan) => {
                  const status = deriveLoanDisplayStatus(loan, nowIso);
                  const fee = calculateLateFee(loan.dueAt, nowIso, 'good');
                  return (
                    <li key={loan.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {loan.bookTitle} · <span className="text-slate-500 dark:text-slate-400 font-normal">{loan.memberName} ({loan.memberCode})</span>
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {loan.loanCode} · Tenggat {formatShortDateId(loan.dueAt)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          loan.status === 'return_requested'
                            ? 'text-amber-700 dark:text-amber-400'
                            : status === 'overdue'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {loan.status === 'return_requested'
                          ? 'Menunggu Validasi'
                          : status === 'overdue'
                            ? `Terlambat ${fee.lateDays}h (${formatRupiah(fee.totalFine)})`
                            : 'Pinjaman Aktif'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {!isAdmin && !isStaff && (
        <>
          {/* Member KPI Strip */}
          <section aria-label="Ringkasan aktivitas member" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Buku Sedang Dipinjam</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {myActiveLoans.length}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Reservasi Antrean</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {myReservations.length}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pengingat Tenggat Baru</p>
              <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-400">
                {unreadNotificationCount}
              </p>
            </div>
          </section>

          {/* Member Due Alerts */}
          <section
            aria-label="Pengingat tenggat member"
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Pengingat Tenggat & Pinjaman Anda
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('member')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Kelola di Ruang Member
              </button>
            </div>

            {memberNotifications.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Belum ada notifikasi tenggat waktu. Jelajahi katalog OPAC untuk meminjam buku baru.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {memberNotifications.slice(0, 3).map((notif) => (
                  <li key={notif.id} className="py-3 space-y-0.5">
                    <p
                      className={`text-xs font-semibold ${
                        notif.type === 'overdue'
                          ? 'text-red-700 dark:text-red-400'
                          : notif.type === 'due_soon'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {notif.title} · {formatShortDateId(notif.createdAt)}
                    </p>
                    <p className="text-slate-800 dark:text-slate-200">{notif.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Quick OPAC Picks for Member */}
          <section aria-label="Rekomendasi bacaan tersedia" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Koleksi Tersedia untuk Anda Pinjam
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Lihat Semua Koleksi OPAC
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recommendedBooks.map((book) => {
                const alreadyMine = loans.some(
                  (l) => l.bookId === book.id && l.memberId === currentUser.uid && l.status !== 'returned'
                );
                return (
                  <article
                    key={book.id}
                    className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {book.category} · Rak {book.shelfCode}
                      </p>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                        {book.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{book.author}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-400">
                        {book.availableCopies}/{book.totalCopies} eks
                      </span>
                      {alreadyMine ? (
                        <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                          Dipinjam
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => borrowBook(book.id, 7)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white"
                        >
                          Pinjam Cepat
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
