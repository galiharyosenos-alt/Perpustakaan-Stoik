import React, { useMemo, useState } from 'react';
import { CheckCircle2, Coins } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import type { BookCondition } from '../types/library';
import {
  calculateLateFee,
  deriveLoanDisplayStatus,
  formatRupiah,
  formatShortDateId,
} from '../utils/libraryRules';

export function StaffDashboardView() {
  const { loans, validateReturn, markFinePaid } = useLibrary();
  const [conditionByLoan, setConditionByLoan] = useState<Record<string, BookCondition>>({});
  const [fineFilter, setFineFilter] = useState<'unpaid' | 'all'>('unpaid');
  const [busyLoanId, setBusyLoanId] = useState<string | null>(null);

  const nowIso = new Date().toISOString();

  const returnQueue = useMemo(() => {
    return loans
      .filter((l) => l.status !== 'returned')
      .sort((a, b) => {
        if (a.status === 'return_requested' && b.status !== 'return_requested') return -1;
        if (b.status === 'return_requested' && a.status !== 'return_requested') return 1;
        return a.dueAt.localeCompare(b.dueAt);
      });
  }, [loans]);

  const fineRecords = useMemo(() => {
    return loans.filter((l) => {
      const live = calculateLateFee(l.dueAt, nowIso, 'good');
      const effectiveFine = l.status === 'returned' ? l.fineAmount : Math.max(l.fineAmount, live.lateFee);
      if (effectiveFine <= 0) return false;
      if (fineFilter === 'unpaid') return !l.finePaid;
      return true;
    });
  }, [loans, fineFilter, nowIso]);

  const waitingValidationCount = returnQueue.filter((l) => l.status === 'return_requested').length;
  const overdueActiveCount = returnQueue.filter(
    (l) => deriveLoanDisplayStatus(l, nowIso) === 'overdue'
  ).length;
  const totalUnpaidFines = loans
    .filter((l) => l.status === 'returned' && l.fineAmount > 0 && !l.finePaid)
    .reduce((acc, l) => acc + l.fineAmount, 0);
  const returnedTotalCount = loans.filter((l) => l.status === 'returned').length;

  const handleValidate = async (loanId: string) => {
    setBusyLoanId(loanId);
    const cond = conditionByLoan[loanId] || 'good';
    await validateReturn(loanId, cond);
    setBusyLoanId(null);
  };

  const handlePayFine = async (loanId: string) => {
    setBusyLoanId(loanId);
    await markFinePaid(loanId);
    setBusyLoanId(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          Meja Staff · Sirkulasi & Denda
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Validasi pengembalian buku fisik/digital ke inventaris dan pantau penyelesaian denda keterlambatan.
        </p>
      </div>

      {/* Staff KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Ajuan Pengembalian</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-400">
            {waitingValidationCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pinjaman Terlambat</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-red-700 dark:text-red-400">
            {overdueActiveCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Denda Belum Lunas</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {formatRupiah(totalUnpaidFines)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Tervalidasi</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {returnedTotalCount}
          </p>
        </div>
      </div>

      {/* Return Validation Queue */}
      <section
        aria-labelledby="return-validation-heading"
        className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
          <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <h2
            id="return-validation-heading"
            className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Validasi Pengembalian Buku
          </h2>
        </div>

        {returnQueue.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
            Semua pinjaman telah divalidasi dan dikembalikan ke inventaris.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Kode</th>
                  <th className="py-2.5 pr-4 font-medium">Peminjam</th>
                  <th className="py-2.5 pr-4 font-medium">Judul Buku</th>
                  <th className="py-2.5 pr-4 font-medium">Tenggat</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 font-medium">Kondisi</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Estimasi Denda</th>
                  <th className="py-2.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {returnQueue.map((loan) => {
                  const selectedCond = conditionByLoan[loan.id] || 'good';
                  const fee = calculateLateFee(loan.dueAt, nowIso, selectedCond);
                  const displayStatus = deriveLoanDisplayStatus(loan, nowIso);
                  const isBusy = busyLoanId === loan.id;

                  return (
                    <tr key={loan.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {loan.loanCode}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {loan.memberName}
                        </div>
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {loan.memberCode}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {loan.bookTitle}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatShortDateId(loan.dueAt)}
                      </td>
                      <td className="py-3 pr-4 text-xs whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            loan.status === 'return_requested'
                              ? 'text-amber-700 dark:text-amber-400'
                              : displayStatus === 'overdue'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {loan.status === 'return_requested'
                            ? 'Ajuan Kembali'
                            : displayStatus === 'overdue'
                              ? `Terlambat (${fee.lateDays}h)`
                              : 'Aktif'}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <label htmlFor={`cond-${loan.id}`} className="sr-only">
                          Kondisi pengembalian {loan.bookTitle}
                        </label>
                        <select
                          id={`cond-${loan.id}`}
                          value={selectedCond}
                          onChange={(e) =>
                            setConditionByLoan((prev) => ({
                              ...prev,
                              [loan.id]: e.target.value as BookCondition,
                            }))
                          }
                          className="px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          <option value="good">Baik (Rp 0)</option>
                          <option value="minor_wear">Aus Ringan (+Rp 15.000)</option>
                          <option value="damaged">Rusak (+Rp 50.000)</option>
                        </select>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatRupiah(fee.totalFine)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleValidate(loan.id)}
                          aria-label={`Validasi pengembalian ${loan.loanCode}`}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white disabled:opacity-50 transition-colors"
                        >
                          {isBusy ? 'Memproses...' : 'Validasi Pengembalian'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Late Fee Monitoring */}
      <section
        aria-labelledby="fine-monitoring-heading"
        className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <h2
              id="fine-monitoring-heading"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Pemantauan Denda Keterlambatan
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter status denda"
            className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setFineFilter('unpaid')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                fineFilter === 'unpaid'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Belum Lunas
            </button>
            <button
              type="button"
              onClick={() => setFineFilter('all')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                fineFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Semua Denda
            </button>
          </div>
        </div>

        {fineRecords.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
            Tidak ada denda keterlambatan pada kategori ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Kode</th>
                  <th className="py-2.5 pr-4 font-medium">Peminjam</th>
                  <th className="py-2.5 pr-4 font-medium">Judul Buku</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Terlambat</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Nominal Denda</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {fineRecords.map((loan) => {
                  const live = calculateLateFee(loan.dueAt, nowIso, 'good');
                  const effectiveDays = loan.status === 'returned' ? loan.lateDays : live.lateDays;
                  const effectiveAmount =
                    loan.status === 'returned' ? loan.fineAmount : Math.max(loan.fineAmount, live.lateFee);
                  const canSettle = loan.status === 'returned' && !loan.finePaid && loan.fineAmount > 0;

                  return (
                    <tr key={loan.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {loan.loanCode}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {loan.memberName}
                      </td>
                      <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">{loan.bookTitle}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {effectiveDays} hari
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatRupiah(effectiveAmount)}
                      </td>
                      <td className="py-3 pr-4 text-xs whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            loan.finePaid
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : loan.status === 'returned'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {loan.finePaid
                            ? 'Lunas'
                            : loan.status === 'returned'
                              ? 'Belum Lunas'
                              : 'Berjalan (Belum Kembali)'}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        {canSettle ? (
                          <button
                            type="button"
                            disabled={busyLoanId === loan.id}
                            onClick={() => handlePayFine(loan.id)}
                            aria-label={`Lunasi denda ${loan.loanCode}`}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 disabled:opacity-50"
                          >
                            Tandai Lunas
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            {loan.finePaid ? 'Selesai' : 'Validasi kembali dahulu'}
                          </span>
                        )}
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
