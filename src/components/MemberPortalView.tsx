import React, { useMemo, useState } from 'react';
import { Bell, BookCheck, CalendarClock, Check } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  calculateLateFee,
  deriveLoanDisplayStatus,
  formatRupiah,
  formatShortDateId,
  getDaysUntilDue,
} from '../utils/libraryRules';

export function MemberPortalView() {
  const {
    currentUser,
    loans,
    reservations,
    memberNotifications,
    unreadNotificationCount,
    requestReturn,
    cancelReservation,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveTab,
  } = useLibrary();

  const [historyFilter, setHistoryFilter] = useState<'all' | 'active' | 'returned'>('all');
  const nowIso = new Date().toISOString();

  const activeUid = currentUser?.uid ?? '';

  const myLoans = useMemo(
    () => (activeUid ? loans.filter((l) => l.memberId === activeUid) : []),
    [loans, activeUid]
  );

  const activeLoans = useMemo(
    () => myLoans.filter((l) => l.status !== 'returned'),
    [myLoans]
  );

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'active') return myLoans.filter((l) => l.status !== 'returned');
    if (historyFilter === 'returned') return myLoans.filter((l) => l.status === 'returned');
    return myLoans;
  }, [myLoans, historyFilter]);

  const myReservations = useMemo(
    () =>
      activeUid
        ? reservations.filter((r) => r.memberId === activeUid && r.status !== 'cancelled')
        : [],
    [reservations, activeUid]
  );

  if (!currentUser) {
    return null;
  }

  return (
    <div className="space-y-8">
      {/* Header & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Ruang Member
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Kelola pinjaman aktif, antrean pemesanan buku, riwayat literasi, dan pengingat tenggat waktu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white whitespace-nowrap self-start sm:self-auto"
        >
          Pinjam Buku Baru
        </button>
      </div>

      {/* Member KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Peminjaman Aktif</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeLoans.length}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Reservasi Berjalan</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {myReservations.length}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Notifikasi Belum Dibaca</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-400">
            {unreadNotificationCount}
          </p>
        </div>
      </div>

      {/* Due-Date & Overdue Notifications */}
      <section
        aria-labelledby="notifications-heading"
        className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2
              id="notifications-heading"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Notifikasi Tenggat Waktu
            </h2>
          </div>

          {unreadNotificationCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Tandai Semua Dibaca
            </button>
          )}
        </div>

        {memberNotifications.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            Belum ada notifikasi tenggat waktu atau pengembalian saat ini.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {memberNotifications.map((notif) => {
              const isOverdue = notif.type === 'overdue';
              const isDueSoon = notif.type === 'due_soon';
              return (
                <li
                  key={notif.id}
                  className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    notif.read ? 'opacity-65' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          isOverdue
                            ? 'text-red-700 dark:text-red-400'
                            : isDueSoon
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {notif.title}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatShortDateId(notif.createdAt)}
                      </span>
                      {!notif.read && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-teal-700 dark:text-teal-400">Baru</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200">{notif.message}</p>
                  </div>

                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(notif.id)}
                      aria-label={`Tandai dibaca notifikasi ${notif.bookTitle}`}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap self-start sm:self-center"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Active Loans & Reservations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Loans */}
        <section
          aria-labelledby="active-loans-heading"
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <CalendarClock className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2
              id="active-loans-heading"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Peminjaman Aktif
            </h2>
          </div>

          {activeLoans.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Tidak ada buku yang sedang Anda pinjam.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Jelajahi Katalog Buku
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeLoans.map((loan) => {
                const displayStatus = deriveLoanDisplayStatus(loan, nowIso);
                const daysLeft = getDaysUntilDue(loan.dueAt, nowIso);
                const liveFine = calculateLateFee(loan.dueAt, nowIso, 'good');

                return (
                  <li key={loan.id} className="py-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {loan.loanCode} · Tenggat {formatShortDateId(loan.dueAt)}
                        </p>
                        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {loan.bookTitle}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{loan.bookAuthor}</p>
                      </div>

                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          displayStatus === 'overdue'
                            ? 'text-red-700 dark:text-red-400'
                            : displayStatus === 'return_requested'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {displayStatus === 'overdue'
                          ? `Terlambat ${liveFine.lateDays} hari`
                          : displayStatus === 'return_requested'
                            ? 'Menunggu Validasi Staff'
                            : daysLeft === 0
                              ? 'Jatuh Tempo Hari Ini'
                              : `Sisa ${daysLeft} hari`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {liveFine.totalFine > 0
                          ? `Estimasi denda: ${formatRupiah(liveFine.totalFine)}`
                          : 'Bebas denda'}
                      </span>

                      {loan.status !== 'return_requested' && (
                        <button
                          type="button"
                          onClick={() => requestReturn(loan.id)}
                          aria-label={`Ajukan pengembalian ${loan.bookTitle}`}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Ajukan Pengembalian
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Active Reservations */}
        <section
          aria-labelledby="reservations-heading"
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <BookCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2
              id="reservations-heading"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Pemesanan & Antrean Buku
            </h2>
          </div>

          {myReservations.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Belum ada pemesanan buku dalam antrean.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {myReservations.map((res) => (
                <li key={res.id} className="py-4 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {res.reservationCode} · Antrean #{res.queuePosition} · Berlaku s.d.{' '}
                      {formatShortDateId(res.expiresAt)}
                    </p>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {res.bookTitle}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{res.bookAuthor}</p>
                  </div>

                  {res.status === 'waiting' || res.status === 'ready' ? (
                    <button
                      type="button"
                      onClick={() => cancelReservation(res.id)}
                      aria-label={`Batalkan reservasi ${res.bookTitle}`}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Batalkan
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      Terpenuhi
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Borrowing History Table */}
      <section
        aria-labelledby="loan-history-heading"
        className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="loan-history-heading"
            className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Riwayat Peminjaman
          </h2>

          <div
            role="group"
            aria-label="Filter riwayat peminjaman"
            className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900"
          >
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'active', label: 'Berjalan' },
                { id: 'returned', label: 'Selesai' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setHistoryFilter(f.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  historyFilter === f.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
            Belum ada riwayat peminjaman pada filter ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Kode</th>
                  <th className="py-2.5 pr-4 font-medium">Judul Buku</th>
                  <th className="py-2.5 pr-4 font-medium">Tgl Pinjam</th>
                  <th className="py-2.5 pr-4 font-medium">Tenggat</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Denda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredHistory.map((loan) => {
                  const status = deriveLoanDisplayStatus(loan, nowIso);
                  return (
                    <tr key={loan.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {loan.loanCode}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {loan.bookTitle}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatShortDateId(loan.borrowedAt)}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatShortDateId(loan.dueAt)}
                      </td>
                      <td className="py-3 pr-4 text-xs whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            status === 'returned'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : status === 'overdue'
                                ? 'text-red-700 dark:text-red-400'
                                : status === 'return_requested'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {status === 'returned'
                            ? 'Dikembalikan'
                            : status === 'overdue'
                              ? 'Terlambat'
                              : status === 'return_requested'
                                ? 'Menunggu Validasi'
                                : 'Dipinjam'}
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {loan.fineAmount > 0
                          ? `${formatRupiah(loan.fineAmount)} (${loan.finePaid ? 'Lunas' : 'Belum Lunas'})`
                          : 'Rp 0'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
