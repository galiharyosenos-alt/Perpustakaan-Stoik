import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLateDays,
  calculateLateFee,
  canAccessWorkspaceTab,
  canDeleteBook,
  computeLibraryMetrics,
  deriveBookStatus,
  deriveLoanDisplayStatus,
  extractPopularThemes,
  generateDueNotifications,
  getDaysUntilDue,
  isValidCoverUrl,
  searchOpacBooks,
  slugifyBook,
  transactionsToCsv,
  validateBookForm,
} from './libraryRules';
import { buildSeoState } from './seo';
import { createSeedBooks } from '../data/seedLibrary';
import type { Book, Loan, Reservation, TransactionLog } from '../types/library';

test('getDaysUntilDue and calculateLateDays compute UTC calendar day differences', () => {
  const ref = '2026-11-26T10:00:00.000Z';
  assert.equal(getDaysUntilDue('2026-11-28T23:59:00.000Z', ref), 2);
  assert.equal(getDaysUntilDue('2026-11-26T00:00:00.000Z', ref), 0);
  assert.equal(getDaysUntilDue('2026-11-23T12:00:00.000Z', ref), -3);

  assert.equal(calculateLateDays('2026-11-28T12:00:00.000Z', ref), 0);
  assert.equal(calculateLateDays('2026-11-23T12:00:00.000Z', ref), 3);
});

test('calculateLateFee applies daily Rp 2.000 rate plus condition damage fees', () => {
  const ref = '2026-11-26T08:00:00.000Z';
  const goodOnTime = calculateLateFee('2026-11-29T08:00:00.000Z', ref, 'good');
  assert.deepEqual(goodOnTime, { lateDays: 0, lateFee: 0, damageFee: 0, totalFine: 0 });

  const lateThreeDaysMinorWear = calculateLateFee('2026-11-23T08:00:00.000Z', ref, 'minor_wear');
  assert.deepEqual(lateThreeDaysMinorWear, {
    lateDays: 3,
    lateFee: 6000,
    damageFee: 15000,
    totalFine: 21000,
  });

  const onTimeDamaged = calculateLateFee('2026-11-26T08:00:00.000Z', ref, 'damaged');
  assert.deepEqual(onTimeDamaged, {
    lateDays: 0,
    lateFee: 0,
    damageFee: 50000,
    totalFine: 50000,
  });
});

test('deriveBookStatus syncs availability while preserving archived status', () => {
  assert.equal(deriveBookStatus(0, 'available'), 'out_of_stock');
  assert.equal(deriveBookStatus(2, 'out_of_stock'), 'available');
  assert.equal(deriveBookStatus(3, 'archived'), 'archived');
});

test('canAccessWorkspaceTab enforces role-based access for unauthenticated, member, staff, and admin', () => {
  assert.equal(canAccessWorkspaceTab(false, null, 'home'), false);
  assert.equal(canAccessWorkspaceTab(false, null, 'catalog'), false);
  assert.equal(canAccessWorkspaceTab(false, null, 'member'), false);
  assert.equal(canAccessWorkspaceTab(false, null, 'staff'), false);
  assert.equal(canAccessWorkspaceTab(false, null, 'admin'), false);

  assert.equal(canAccessWorkspaceTab(true, 'member', 'home'), true);
  assert.equal(canAccessWorkspaceTab(true, 'member', 'catalog'), true);
  assert.equal(canAccessWorkspaceTab(true, 'member', 'member'), true);
  assert.equal(canAccessWorkspaceTab(true, 'member', 'staff'), false);
  assert.equal(canAccessWorkspaceTab(true, 'member', 'admin'), false);

  assert.equal(canAccessWorkspaceTab(true, 'staff', 'home'), true);
  assert.equal(canAccessWorkspaceTab(true, 'staff', 'staff'), true);
  assert.equal(canAccessWorkspaceTab(true, 'staff', 'admin'), false);

  assert.equal(canAccessWorkspaceTab(true, 'admin', 'home'), true);
  assert.equal(canAccessWorkspaceTab(true, 'admin', 'admin'), true);
  assert.equal(canAccessWorkspaceTab(true, 'admin', 'staff'), true);
  assert.equal(canAccessWorkspaceTab(true, 'admin', 'member'), true);
});

test('searchOpacBooks searches by author, title, thematic keywords, and call number', () => {
  const books = createSeedBooks();

  const byAuthor = searchOpacBooks(books, {
    query: 'Seneca',
    scope: 'author',
    category: 'Semua',
    availability: 'all',
    sortBy: 'relevance',
  });
  assert.equal(byAuthor.length, 1);
  assert.equal(byAuthor[0].id, 'book_seneca_letters');

  const byTheme = searchOpacBooks(books, {
    query: 'dikotomi kendali',
    scope: 'keywords',
    category: 'Semua',
    availability: 'all',
    sortBy: 'relevance',
  });
  assert.ok(byTheme.length >= 2);
  assert.ok(byTheme.some((b) => b.id === 'book_epictetus_discourses'));
  assert.ok(byTheme.some((b) => b.id === 'book_filosofi_teras'));

  const byCallNumber = searchOpacBooks(books, {
    query: '188 MAR',
    scope: 'identifier',
    category: 'Semua',
    availability: 'all',
    sortBy: 'relevance',
  });
  assert.equal(byCallNumber.length, 1);
  assert.equal(byCallNumber[0].id, 'book_meditations');

  const popularThemes = extractPopularThemes(books, 5);
  assert.ok(popularThemes.length > 0);
  assert.equal(slugifyBook('Meditations (Edisi)', 'Marcus Aurelius'), 'meditations-edisi-marcus-aurelius');
});

test('buildSeoState generates Schema.org JSON-LD for book detail and OPAC search results', () => {
  const books = createSeedBooks();
  const bookSeo = buildSeoState({
    query: '',
    category: 'Semua',
    selectedBook: books[0],
    matchedBooks: books,
    originUrl: 'https://stoik.id',
    pathname: '/',
    search: '?buku=meditations-marcus-aurelius',
  });
  assert.match(bookSeo.title, /Meditations/);
  assert.equal(bookSeo.jsonLd['@type'], 'Book');

  const searchSeo = buildSeoState({
    query: 'ketenangan batin',
    category: 'Semua',
    selectedBook: null,
    matchedBooks: books.slice(0, 2),
    originUrl: 'https://stoik.id',
    pathname: '/',
    search: '?q=ketenangan+batin',
  });
  assert.match(searchSeo.title, /ketenangan batin/);
  assert.equal(searchSeo.jsonLd['@type'], 'SearchResultsPage');
});

test('validateBookForm rejects missing required fields and invalid stock bounds', () => {
  const invalid = validateBookForm({
    title: '',
    author: 'Seneca',
    isbn: '123',
    callNumber: '',
    category: 'Filsafat Stoik',
    keywordsText: '',
    publisher: 'Stoik Press',
    publishYear: 900,
    pages: 0,
    language: '',
    edition: '',
    shelfCode: '',
    synopsis: 'Ringkasan',
    coverUrl: '/cover.jpg',
    totalCopies: 3,
    availableCopies: 5,
  });

  assert.ok(invalid.title);
  assert.ok(invalid.isbn);
  assert.ok(invalid.callNumber);
  assert.ok(invalid.keywordsText);
  assert.ok(invalid.publishYear);
  assert.ok(invalid.pages);
  assert.ok(invalid.shelfCode);
  assert.ok(invalid.availableCopies);

  const valid = validateBookForm({
    title: 'Meditations',
    author: 'Marcus Aurelius',
    isbn: '978-0-14-044933-4',
    callNumber: '188 MAR m',
    category: 'Filsafat Stoik',
    keywordsText: 'ketenangan batin, pengendalian diri',
    publisher: 'Penguin Classics',
    publishYear: 2006,
    pages: 256,
    language: 'Indonesia',
    edition: 'Edisi Anotasi',
    shelfCode: 'A-01',
    synopsis: 'Catatan refleksi harian Kaisar Marcus Aurelius.',
    coverUrl: '/cover.jpg',
    totalCopies: 5,
    availableCopies: 4,
  });
  assert.deepEqual(valid, {});
});

test('generateDueNotifications creates due_soon and overdue alerts for member active loans', () => {
  const ref = '2026-11-26T08:00:00.000Z';
  const baseLoan: Omit<Loan, 'id' | 'bookTitle' | 'dueAt' | 'status'> = {
    loanCode: 'LN-001',
    bookId: 'book-1',
    bookAuthor: 'Marcus Aurelius',
    bookIsbn: '978-01',
    memberId: 'mem-1',
    memberName: 'Nadia Pratama',
    memberCode: 'MBR-101',
    borrowedAt: '2026-11-15T08:00:00.000Z',
    returnedAt: '',
    returnRequestedAt: '',
    conditionOnReturn: 'none',
    lateDays: 0,
    fineAmount: 0,
    finePaid: false,
    validatedBy: '',
    createdAt: '2026-11-15T08:00:00.000Z',
    updatedAt: '2026-11-15T08:00:00.000Z',
  };

  const loans: Loan[] = [
    { ...baseLoan, id: 'l1', bookTitle: 'Meditations', dueAt: '2026-11-24T08:00:00.000Z', status: 'active' },
    { ...baseLoan, id: 'l2', bookTitle: 'Letters from a Stoic', dueAt: '2026-11-27T08:00:00.000Z', status: 'active' },
    { ...baseLoan, id: 'l3', bookTitle: 'Returned Book', dueAt: '2026-11-20T08:00:00.000Z', status: 'returned' },
  ];

  assert.equal(deriveLoanDisplayStatus(loans[0], ref), 'overdue');
  assert.equal(deriveLoanDisplayStatus(loans[1], ref), 'active');

  const notifs = generateDueNotifications(loans, 'mem-1', ref);
  assert.equal(notifs.length, 2);
  assert.equal(notifs[0].type, 'overdue');
  assert.equal(notifs[1].type, 'due_soon');
});

test('computeLibraryMetrics and transactionsToCsv summarize library operations accurately', () => {
  const ref = '2026-11-26T08:00:00.000Z';
  const books: Book[] = [
    {
      id: 'b1',
      slug: 'meditations-marcus-aurelius',
      title: 'Meditations',
      author: 'Marcus Aurelius',
      isbn: '978-0-14-044933-4',
      callNumber: '188 MAR m',
      category: 'Filsafat Stoik',
      keywords: ['ketenangan batin'],
      publisher: 'Penguin',
      publishYear: 2006,
      pages: 256,
      language: 'Indonesia',
      edition: 'Cetakan 1',
      shelfCode: 'A-01',
      synopsis: 'Refleksi Stoik.',
      coverUrl: '/cover.jpg',
      totalCopies: 5,
      availableCopies: 3,
      reservedCopies: 1,
      status: 'available',
      createdAt: ref,
      updatedAt: ref,
    },
  ];
  const loans: Loan[] = [
    {
      id: 'l1',
      loanCode: 'LN-01',
      bookId: 'b1',
      bookTitle: 'Meditations',
      bookAuthor: 'Marcus Aurelius',
      bookIsbn: '978-0-14-044933-4',
      memberId: 'm1',
      memberName: 'Nadia',
      memberCode: 'MBR-01',
      borrowedAt: '2026-11-18T08:00:00.000Z',
      dueAt: '2026-11-24T08:00:00.000Z',
      returnedAt: '',
      returnRequestedAt: '',
      conditionOnReturn: 'none',
      status: 'active',
      lateDays: 0,
      fineAmount: 0,
      finePaid: false,
      validatedBy: '',
      createdAt: ref,
      updatedAt: ref,
    },
    {
      id: 'l2',
      loanCode: 'LN-02',
      bookId: 'b1',
      bookTitle: 'Meditations',
      bookAuthor: 'Marcus Aurelius',
      bookIsbn: '978-0-14-044933-4',
      memberId: 'm2',
      memberName: 'Bima',
      memberCode: 'MBR-02',
      borrowedAt: '2026-11-01T08:00:00.000Z',
      dueAt: '2026-11-08T08:00:00.000Z',
      returnedAt: '2026-11-10T08:00:00.000Z',
      returnRequestedAt: '',
      conditionOnReturn: 'good',
      status: 'returned',
      lateDays: 2,
      fineAmount: 4000,
      finePaid: true,
      validatedBy: 'Staff',
      createdAt: ref,
      updatedAt: ref,
    },
  ];
  const reservations: Reservation[] = [];
  const txs: TransactionLog[] = [
    {
      id: 'tx1',
      type: 'fine_paid',
      bookId: 'b1',
      bookTitle: 'Meditations, Edisi Baru',
      memberId: 'm2',
      memberName: 'Bima',
      actorId: 's1',
      actorName: 'Staff Sirkulasi',
      amount: 4000,
      notes: 'Pelunasan denda 2 hari',
      createdAt: ref,
    },
  ];

  const metrics = computeLibraryMetrics(books, loans, reservations, txs, ref);
  assert.equal(metrics.totalTitles, 1);
  assert.equal(metrics.totalCopies, 5);
  assert.equal(metrics.availableCopies, 3);
  assert.equal(metrics.borrowedCopies, 1);
  assert.equal(metrics.overdueCount, 1);
  assert.equal(metrics.collectedFines, 4000);
  assert.equal(metrics.unpaidFines, 4000);

  const csv = transactionsToCsv(txs);
  assert.match(csv, /"Meditations, Edisi Baru"/);
  assert.match(csv, /4000/);
});

test('isValidCoverUrl and canDeleteBook enforce cover format and active-loan deletion guard', () => {
  assert.equal(isValidCoverUrl('https://example.com/cover.jpg'), true);
  assert.equal(isValidCoverUrl('/src/assets/images/cover_meditations_1795684430228.jpg'), true);
  assert.equal(isValidCoverUrl('data:image/webp;base64,UklGRh4AAABXRUJQ'), true);
  assert.equal(isValidCoverUrl('javascript:alert(1)'), false);
  assert.equal(isValidCoverUrl(''), false);

  const loans: Loan[] = [
    {
      id: 'l_active',
      loanCode: 'LN-10',
      bookId: 'book_in_use',
      bookTitle: 'Meditations',
      bookAuthor: 'Marcus Aurelius',
      bookIsbn: '978-0-14-044933-4',
      memberId: 'm1',
      memberName: 'Nadia',
      memberCode: 'MBR-01',
      borrowedAt: '2026-11-20T08:00:00.000Z',
      dueAt: '2026-11-27T08:00:00.000Z',
      returnedAt: '',
      returnRequestedAt: '',
      conditionOnReturn: 'none',
      status: 'active',
      lateDays: 0,
      fineAmount: 0,
      finePaid: false,
      validatedBy: '',
      createdAt: '2026-11-20T08:00:00.000Z',
      updatedAt: '2026-11-20T08:00:00.000Z',
    },
  ];

  assert.equal(canDeleteBook('book_in_use', loans).ok, false);
  assert.equal(canDeleteBook('book_free', loans).ok, true);
});

