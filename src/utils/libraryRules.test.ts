import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLateDays,
  calculateLateFee,
  computeLibraryMetrics,
  deriveBookStatus,
  deriveLoanDisplayStatus,
  generateDueNotifications,
  getDaysUntilDue,
  transactionsToCsv,
  validateBookForm,
} from './libraryRules';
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

test('validateBookForm rejects missing required fields and invalid stock bounds', () => {
  const invalid = validateBookForm({
    title: '',
    author: 'Seneca',
    isbn: '123',
    category: 'Filsafat Stoik',
    publisher: 'Stoik Press',
    publishYear: 900,
    pages: 0,
    shelfCode: '',
    synopsis: 'Ringkasan',
    coverUrl: '/cover.jpg',
    totalCopies: 3,
    availableCopies: 5,
  });

  assert.ok(invalid.title);
  assert.ok(invalid.isbn);
  assert.ok(invalid.publishYear);
  assert.ok(invalid.pages);
  assert.ok(invalid.shelfCode);
  assert.ok(invalid.availableCopies);

  const valid = validateBookForm({
    title: 'Meditations',
    author: 'Marcus Aurelius',
    isbn: '978-0-14-044933-4',
    category: 'Filsafat Stoik',
    publisher: 'Penguin Classics',
    publishYear: 2006,
    pages: 256,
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
      title: 'Meditations',
      author: 'Marcus Aurelius',
      isbn: '978-0-14-044933-4',
      category: 'Filsafat Stoik',
      publisher: 'Penguin',
      publishYear: 2006,
      pages: 256,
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
