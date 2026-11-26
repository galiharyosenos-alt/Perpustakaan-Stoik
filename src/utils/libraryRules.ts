import type {
  Book,
  BookCondition,
  BookFormInput,
  BookStatus,
  LibraryNotification,
  Loan,
  LoanStatus,
  Reservation,
  TransactionLog,
} from '../types/library';

export const DAILY_LATE_FEE_IDR = 2000;
export const DEFAULT_LOAN_DAYS = 7;
export const DUE_SOON_THRESHOLD_DAYS = 2;

const MS_PER_DAY = 86_400_000;

function toUtcMidnightMs(iso: string): number {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return NaN;
  }
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function getDaysUntilDue(dueAtIso: string, referenceIso: string): number {
  const dueMs = toUtcMidnightMs(dueAtIso);
  const refMs = toUtcMidnightMs(referenceIso);
  if (Number.isNaN(dueMs) || Number.isNaN(refMs)) {
    return 0;
  }
  return Math.round((dueMs - refMs) / MS_PER_DAY);
}

export function calculateLateDays(dueAtIso: string, referenceIso: string): number {
  const diffDays = getDaysUntilDue(dueAtIso, referenceIso);
  return diffDays < 0 ? Math.abs(diffDays) : 0;
}

export const BOOK_CONDITION_LABELS: Record<BookCondition, string> = {
  none: 'Belum Diperiksa',
  good: 'Baik',
  minor_wear: 'Aus Ringan',
  damaged: 'Rusak',
};

export function getConditionFee(condition: BookCondition): number {
  switch (condition) {
    case 'minor_wear':
      return 15000;
    case 'damaged':
      return 50000;
    case 'good':
    case 'none':
    default:
      return 0;
  }
}

export function calculateLateFee(
  dueAtIso: string,
  referenceIso: string,
  condition: BookCondition = 'good'
): {
  lateDays: number;
  lateFee: number;
  damageFee: number;
  totalFine: number;
} {
  const lateDays = calculateLateDays(dueAtIso, referenceIso);
  const lateFee = lateDays * DAILY_LATE_FEE_IDR;
  const damageFee = getConditionFee(condition);
  return {
    lateDays,
    lateFee,
    damageFee,
    totalFine: lateFee + damageFee,
  };
}

export function deriveLoanDisplayStatus(loan: Loan, referenceIso: string): LoanStatus {
  if (loan.status === 'returned') {
    return 'returned';
  }
  if (loan.status === 'return_requested') {
    return 'return_requested';
  }
  const lateDays = calculateLateDays(loan.dueAt, referenceIso);
  if (lateDays > 0) {
    return 'overdue';
  }
  return 'active';
}

export function deriveBookStatus(availableCopies: number, currentStatus: BookStatus): BookStatus {
  if (currentStatus === 'archived') {
    return 'archived';
  }
  return availableCopies > 0 ? 'available' : 'out_of_stock';
}

export function validateBookForm(input: BookFormInput): Record<string, string> {
  const errors: Record<string, string> = {};

  const title = input.title.trim();
  const author = input.author.trim();
  const isbn = input.isbn.trim();
  const category = input.category.trim();
  const publisher = input.publisher.trim();
  const shelfCode = input.shelfCode.trim();
  const synopsis = input.synopsis.trim();
  const coverUrl = input.coverUrl.trim();

  if (title.length < 1 || title.length > 200) {
    errors.title = 'Judul buku wajib diisi (maksimal 200 karakter).';
  }
  if (author.length < 1 || author.length > 150) {
    errors.author = 'Nama penulis wajib diisi (maksimal 150 karakter).';
  }
  if (isbn.length < 5 || isbn.length > 32) {
    errors.isbn = 'ISBN wajib diisi (5–32 karakter).';
  }
  if (category.length < 1 || category.length > 64) {
    errors.category = 'Kategori wajib dipilih.';
  }
  if (publisher.length < 1 || publisher.length > 120) {
    errors.publisher = 'Penerbit wajib diisi.';
  }
  if (!Number.isInteger(input.publishYear) || input.publishYear < 1000 || input.publishYear > 2100) {
    errors.publishYear = 'Tahun terbit harus antara 1000 dan 2100.';
  }
  if (!Number.isInteger(input.pages) || input.pages < 1 || input.pages > 10000) {
    errors.pages = 'Jumlah halaman harus antara 1 dan 10.000.';
  }
  if (shelfCode.length < 1 || shelfCode.length > 32) {
    errors.shelfCode = 'Kode rak wajib diisi.';
  }
  if (synopsis.length < 1 || synopsis.length > 2000) {
    errors.synopsis = 'Sinopsis wajib diisi (maksimal 2000 karakter).';
  }
  if (coverUrl.length < 1 || coverUrl.length > 500) {
    errors.coverUrl = 'URL sampul buku wajib diisi.';
  }
  if (!Number.isInteger(input.totalCopies) || input.totalCopies < 0 || input.totalCopies > 5000) {
    errors.totalCopies = 'Total eksemplar harus berupa bilangan bulat 0–5000.';
  }
  if (
    !Number.isInteger(input.availableCopies) ||
    input.availableCopies < 0 ||
    input.availableCopies > input.totalCopies
  ) {
    errors.availableCopies = 'Eksemplar tersedia tidak boleh melebihi total eksemplar.';
  }

  return errors;
}

export function generateDueNotifications(
  loans: Loan[],
  memberId: string,
  referenceIso: string
): LibraryNotification[] {
  const alerts: LibraryNotification[] = [];

  for (const loan of loans) {
    if (loan.memberId !== memberId || loan.status === 'returned') {
      continue;
    }
    const daysUntilDue = getDaysUntilDue(loan.dueAt, referenceIso);
    if (daysUntilDue < 0) {
      const lateDays = Math.abs(daysUntilDue);
      const projectedFine = lateDays * DAILY_LATE_FEE_IDR;
      alerts.push({
        id: `auto_overdue_${loan.id}`,
        memberId,
        loanId: loan.id,
        bookTitle: loan.bookTitle,
        type: 'overdue',
        title: `Tenggat Terlewati (${lateDays} hari)`,
        message: `Buku "${loan.bookTitle}" melewati tenggat ${formatShortDateId(loan.dueAt)}. Estimasi denda berjalan ${formatRupiah(projectedFine)}.`,
        read: false,
        createdAt: referenceIso,
      });
    } else if (daysUntilDue <= DUE_SOON_THRESHOLD_DAYS) {
      const label = daysUntilDue === 0 ? 'Hari Ini' : `${daysUntilDue} hari lagi`;
      alerts.push({
        id: `auto_duesoon_${loan.id}`,
        memberId,
        loanId: loan.id,
        bookTitle: loan.bookTitle,
        type: 'due_soon',
        title: `Pengingat Tenggat (${label})`,
        message: `Segera kembalikan "${loan.bookTitle}" sebelum ${formatShortDateId(loan.dueAt)} untuk menghindari denda keterlambatan.`,
        read: false,
        createdAt: referenceIso,
      });
    }
  }

  return alerts;
}

export function computeLibraryMetrics(
  books: Book[],
  loans: Loan[],
  reservations: Reservation[],
  transactions: TransactionLog[],
  referenceIso: string
) {
  const activeBooks = books.filter((b) => b.status !== 'archived');
  const totalTitles = activeBooks.length;
  const totalCopies = activeBooks.reduce((acc, b) => acc + b.totalCopies, 0);
  const availableCopies = activeBooks.reduce((acc, b) => acc + b.availableCopies, 0);
  const activeLoans = loans.filter((l) => l.status !== 'returned');
  const overdueLoans = activeLoans.filter((l) => deriveLoanDisplayStatus(l, referenceIso) === 'overdue');
  const returnRequestedLoans = loans.filter((l) => l.status === 'return_requested');
  const activeReservations = reservations.filter((r) => r.status === 'waiting' || r.status === 'ready');

  const collectedFines = loans
    .filter((l) => l.finePaid && l.fineAmount > 0)
    .reduce((acc, l) => acc + l.fineAmount, 0);

  const unpaidFines = loans
    .filter((l) => !l.finePaid)
    .reduce((acc, l) => {
      if (l.status === 'returned') {
        return acc + l.fineAmount;
      }
      const live = calculateLateFee(l.dueAt, referenceIso, 'good');
      return acc + Math.max(l.fineAmount, live.lateFee);
    }, 0);

  return {
    totalTitles,
    totalCopies,
    availableCopies,
    borrowedCopies: activeLoans.length,
    overdueCount: overdueLoans.length,
    returnRequestedCount: returnRequestedLoans.length,
    activeReservationsCount: activeReservations.length,
    totalTransactions: transactions.length,
    collectedFines,
    unpaidFines,
  };
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  return `Rp ${rounded.toLocaleString('id-ID')}`;
}

export function formatShortDateId(iso: string): string {
  if (!iso) {
    return '-';
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '-';
  }
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function transactionsToCsv(transactions: TransactionLog[]): string {
  const header = ['ID Transaksi', 'Tanggal', 'Jenis', 'Judul Buku', 'Peminjam', 'Petugas', 'Nominal (IDR)', 'Catatan'];
  const rows = transactions.map((tx) => [
    escapeCsvCell(tx.id),
    escapeCsvCell(tx.createdAt),
    escapeCsvCell(tx.type),
    escapeCsvCell(tx.bookTitle),
    escapeCsvCell(tx.memberName || '-'),
    escapeCsvCell(tx.actorName),
    escapeCsvCell(tx.amount),
    escapeCsvCell(tx.notes),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
