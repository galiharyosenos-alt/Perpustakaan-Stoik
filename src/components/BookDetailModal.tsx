import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import type { Book } from '../types/library';
import { useLibrary } from '../context/LibraryContext';

interface BookDetailModalProps {
  book: Book | null;
  onClose: () => void;
  onSelectKeyword?: (keyword: string) => void;
  onEditBook?: (book: Book) => void;
}

export function BookDetailModal({
  book,
  onClose,
  onSelectKeyword,
  onEditBook,
}: BookDetailModalProps) {
  const { borrowBook, reserveBook, loans, reservations, currentUser } = useLibrary();
  const [durationDays, setDurationDays] = useState<number>(7);
  const [submitting, setSubmitting] = useState(false);

  if (!book) return null;

  const isBorrowedByMe = Boolean(
    currentUser &&
      loans.some(
        (l) => l.bookId === book.id && l.memberId === currentUser.uid && l.status !== 'returned'
      )
  );
  const isReservedByMe = Boolean(
    currentUser &&
      reservations.some(
        (r) =>
          r.bookId === book.id &&
          r.memberId === currentUser.uid &&
          (r.status === 'waiting' || r.status === 'ready')
      )
  );

  const handleBorrow = async () => {
    setSubmitting(true);
    const ok = await borrowBook(book.id, durationDays);
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  const handleReserve = async () => {
    setSubmitting(true);
    const ok = await reserveBook(book.id);
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
    >
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {book.category} · No. Panggil {book.callNumber} · Rak {book.shelfCode} · {book.publishYear}
            </p>
            <h2
              id="book-detail-title"
              className="font-display text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {book.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{book.author}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail buku"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-start">
          <div className="aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
            {book.coverUrl ? (
              <img
                src={book.coverUrl}
                alt={`Sampul buku ${book.title}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <BookOpen className="w-10 h-10 text-slate-400" aria-hidden="true" />
            )}
          </div>

          <div className="sm:col-span-2 space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {book.synopsis}
            </p>

            {book.keywords.length > 0 && (
              <div className="pt-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  Tema OPAC:{' '}
                </span>
                {book.keywords.map((kw, index) => (
                  <React.Fragment key={kw}>
                    {index > 0 && <span className="mx-1.5 text-slate-400">·</span>}
                    {onSelectKeyword ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectKeyword(kw);
                          onClose();
                        }}
                        className="text-teal-700 dark:text-teal-400 hover:underline font-medium"
                      >
                        {kw}
                      </button>
                    ) : (
                      <span className="font-medium">{kw}</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-slate-700 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">ISBN</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {book.isbn}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Nomor Panggil OPAC</dt>
                <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {book.callNumber}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Penerbit & Edisi</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {book.publisher} ({book.edition})
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Bahasa & Ketebalan</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {book.language} · {book.pages} hlm
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500 dark:text-slate-400">Stok Inventaris</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {book.availableCopies} / {book.totalCopies} tersedia ({book.reservedCopies} dipesan)
                </dd>
              </div>
            </dl>

            {book.availableCopies > 0 && !isBorrowedByMe && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <label
                    htmlFor="loan-duration-select"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Durasi Peminjaman
                  </label>
                  <select
                    id="loan-duration-select"
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value={7}>7 Hari (Standar)</option>
                    <option value={14}>14 Hari (Ekstensi)</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-end gap-3">
          {currentUser?.role === 'admin' && onEditBook && (
            <button
              type="button"
              onClick={() => {
                onEditBook(book);
                onClose();
              }}
              className="mr-auto px-4 py-2 text-xs font-semibold rounded-lg border border-teal-700 dark:border-teal-500 text-teal-800 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/30 transition-colors"
            >
              Edit Koleksi (Admin)
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Tutup
          </button>

          {isBorrowedByMe ? (
            <span className="text-xs font-medium text-teal-700 dark:text-teal-400 px-3 py-2">
              Sedang Anda pinjam
            </span>
          ) : book.availableCopies > 0 ? (
            <button
              type="button"
              disabled={submitting}
              onClick={handleBorrow}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Memproses...' : currentUser ? 'Konfirmasi Pinjam Buku' : 'Masuk & Pinjam Buku'}
            </button>
          ) : isReservedByMe ? (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400 px-3 py-2">
              Sudah dalam antrean reservasi Anda
            </span>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleReserve}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Memproses...' : currentUser ? 'Pesan Buku (Antrean)' : 'Masuk & Pesan Buku'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
