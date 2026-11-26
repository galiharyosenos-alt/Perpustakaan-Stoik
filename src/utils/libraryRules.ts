import type {
  Book,
  BookCondition,
  BookFormInput,
  BookStatus,
  LibraryNotification,
  Loan,
  LoanStatus,
  OpacSearchScope,
  OpacSortBy,
  Reservation,
  TransactionLog,
  UserRole,
  WorkspaceTab,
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

export function slugifyBook(title: string, author: string): string {
  const combined = `${title} ${author}`
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return combined.slice(0, 180) || 'buku-stoik';
}

export function parseKeywordsInput(raw: string): string[] {
  const items = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0 && s.length <= 64);
  return Array.from(new Set(items)).slice(0, 12);
}

export function canAccessWorkspaceTab(
  isAuthenticated: boolean,
  role: UserRole | null,
  tab: WorkspaceTab
): boolean {
  if (tab === 'catalog') {
    return true;
  }
  if (!isAuthenticated || !role) {
    return false;
  }
  if (tab === 'member') {
    return role === 'member' || role === 'staff' || role === 'admin';
  }
  if (tab === 'staff') {
    return role === 'staff' || role === 'admin';
  }
  if (tab === 'admin') {
    return role === 'admin';
  }
  return false;
}

export interface OpacSearchOptions {
  query: string;
  scope: OpacSearchScope;
  category: string;
  availability: 'all' | 'available' | 'out_of_stock';
  sortBy: OpacSortBy;
}

export function searchOpacBooks(books: Book[], options: OpacSearchOptions): Book[] {
  const q = options.query.trim().toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);

  const scored: { book: Book; score: number }[] = [];

  for (const book of books) {
    if (book.status === 'archived') continue;
    if (options.category !== 'Semua' && book.category !== options.category) continue;
    if (options.availability === 'available' && book.availableCopies < 1) continue;
    if (options.availability === 'out_of_stock' && book.availableCopies > 0) continue;

    if (terms.length === 0) {
      scored.push({ book, score: 1 });
      continue;
    }

    const titleLower = book.title.toLowerCase();
    const authorLower = book.author.toLowerCase();
    const keywordsJoined = book.keywords.join(' ').toLowerCase();
    const categoryLower = book.category.toLowerCase();
    const synopsisLower = book.synopsis.toLowerCase();
    const identifierLower = `${book.isbn} ${book.callNumber} ${book.shelfCode}`.toLowerCase();

    let totalScore = 0;
    let matchesAllTerms = true;

    for (const term of terms) {
      let termScore = 0;
      if (options.scope === 'title') {
        if (titleLower.includes(term)) termScore += 10;
      } else if (options.scope === 'author') {
        if (authorLower.includes(term)) termScore += 10;
      } else if (options.scope === 'keywords') {
        if (keywordsJoined.includes(term)) termScore += 10;
        if (categoryLower.includes(term)) termScore += 5;
        if (synopsisLower.includes(term)) termScore += 3;
      } else if (options.scope === 'identifier') {
        if (identifierLower.includes(term)) termScore += 10;
      } else {
        if (titleLower.includes(term)) termScore += 10;
        if (authorLower.includes(term)) termScore += 8;
        if (keywordsJoined.includes(term)) termScore += 7;
        if (categoryLower.includes(term)) termScore += 4;
        if (synopsisLower.includes(term)) termScore += 2;
        if (identifierLower.includes(term)) termScore += 5;
      }

      if (termScore === 0) {
        matchesAllTerms = false;
        break;
      }
      totalScore += termScore;
    }

    if (matchesAllTerms) {
      scored.push({ book, score: totalScore });
    }
  }

  scored.sort((a, b) => {
    switch (options.sortBy) {
      case 'title_asc':
        return a.book.title.localeCompare(b.book.title, 'id');
      case 'year_desc':
        return b.book.publishYear - a.book.publishYear;
      case 'available_desc':
        return b.book.availableCopies - a.book.availableCopies;
      case 'relevance':
      default:
        if (b.score !== a.score) return b.score - a.score;
        return b.book.availableCopies - a.book.availableCopies;
    }
  });

  return scored.map((item) => item.book);
}

export function extractPopularThemes(books: Book[], limit = 10): string[] {
  const counts = new Map<string, number>();
  for (const book of books) {
    if (book.status === 'archived') continue;
    for (const kw of book.keywords) {
      const clean = kw.trim().toLowerCase();
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([kw]) => kw);
}

export const MAX_COVER_URL_LENGTH = 120_000;

export function isValidCoverUrl(raw: string): boolean {
  const value = raw.trim();
  if (value.length < 1 || value.length > MAX_COVER_URL_LENGTH) {
    return false;
  }
  return (
    value.startsWith('https://') ||
    value.startsWith('http://') ||
    value.startsWith('/') ||
    value.startsWith('data:image/')
  );
}

export function canDeleteBook(bookId: string, loans: Loan[]): { ok: boolean; reason?: string } {
  const hasActiveLoan = loans.some((l) => l.bookId === bookId && l.status !== 'returned');
  if (hasActiveLoan) {
    return {
      ok: false,
      reason: 'Buku masih memiliki pinjaman aktif atau tertunda. Selesaikan pengembalian atau arsipkan terlebih dahulu.',
    };
  }
  return { ok: true };
}

export function validateBookForm(input: BookFormInput): Record<string, string> {
  const errors: Record<string, string> = {};

  const title = input.title.trim();
  const author = input.author.trim();
  const isbn = input.isbn.trim();
  const callNumber = input.callNumber.trim();
  const category = input.category.trim();
  const keywords = parseKeywordsInput(input.keywordsText);
  const publisher = input.publisher.trim();
  const language = input.language.trim();
  const edition = input.edition.trim();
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
  if (callNumber.length < 2 || callNumber.length > 32) {
    errors.callNumber = 'Nomor panggil OPAC wajib diisi (2–32 karakter).';
  }
  if (category.length < 1 || category.length > 64) {
    errors.category = 'Nama koleksi / kategori wajib diisi (1–64 karakter).';
  }
  if (keywords.length < 1) {
    errors.keywordsText = 'Minimal 1 kata kunci tema wajib diisi (pisahkan dengan koma).';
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
  if (language.length < 2 || language.length > 32) {
    errors.language = 'Bahasa buku wajib diisi.';
  }
  if (edition.length < 1 || edition.length > 64) {
    errors.edition = 'Edisi buku wajib diisi.';
  }
  if (shelfCode.length < 1 || shelfCode.length > 32) {
    errors.shelfCode = 'Kode rak wajib diisi.';
  }
  if (synopsis.length < 1 || synopsis.length > 2000) {
    errors.synopsis = 'Deskripsi / sinopsis buku wajib diisi (maksimal 2000 karakter).';
  }
  if (coverUrl.length < 1) {
    errors.coverUrl = 'Gambar sampul buku wajib diisi atau diunggah.';
  } else if (coverUrl.length > MAX_COVER_URL_LENGTH) {
    errors.coverUrl = 'Ukuran gambar atau URL sampul melebihi batas (120 KB).';
  } else if (!isValidCoverUrl(coverUrl)) {
    errors.coverUrl = 'URL sampul harus diawali https://, http://, /, atau unggahan gambar valid.';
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
