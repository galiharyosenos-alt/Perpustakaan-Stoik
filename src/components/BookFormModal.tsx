import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Book, BookFormInput } from '../types/library';
import { BOOK_CATEGORIES, COVER_PRESETS } from '../data/seedLibrary';
import { validateBookForm } from '../utils/libraryRules';

interface BookFormModalProps {
  isOpen: boolean;
  editingBook: Book | null;
  onClose: () => void;
  onSubmit: (input: BookFormInput) => Promise<boolean>;
}

const EMPTY_FORM: BookFormInput = {
  title: '',
  author: '',
  isbn: '',
  category: 'Filsafat Stoik',
  publisher: '',
  publishYear: 2024,
  pages: 240,
  shelfCode: '',
  synopsis: '',
  coverUrl: COVER_PRESETS[0].url,
  totalCopies: 3,
  availableCopies: 3,
};

export function BookFormModal({ isOpen, editingBook, onClose, onSubmit }: BookFormModalProps) {
  const [form, setForm] = useState<BookFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingBook) {
      setForm({
        title: editingBook.title,
        author: editingBook.author,
        isbn: editingBook.isbn,
        category: editingBook.category,
        publisher: editingBook.publisher,
        publishYear: editingBook.publishYear,
        pages: editingBook.pages,
        shelfCode: editingBook.shelfCode,
        synopsis: editingBook.synopsis,
        coverUrl: editingBook.coverUrl,
        totalCopies: editingBook.totalCopies,
        availableCopies: editingBook.availableCopies,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrors({});
  }, [editingBook, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBookForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setSubmitting(true);
    const ok = await onSubmit(form);
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
    >
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-4">
          <h2
            id="book-form-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {editingBook ? 'Edit Data Buku & Inventaris' : 'Tambah Koleksi Buku Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir buku"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="book-title-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Judul Buku
              </label>
              <input
                id="book-title-input"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Contoh: Meditations"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.title && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.title}</p>}
            </div>

            <div>
              <label
                htmlFor="book-author-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Penulis
              </label>
              <input
                id="book-author-input"
                type="text"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                placeholder="Contoh: Marcus Aurelius"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.author && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.author}</p>}
            </div>

            <div>
              <label
                htmlFor="book-isbn-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                ISBN
              </label>
              <input
                id="book-isbn-input"
                type="text"
                value={form.isbn}
                onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                placeholder="978-0-14-044933-4"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.isbn && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.isbn}</p>}
            </div>

            <div>
              <label
                htmlFor="book-category-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Kategori
              </label>
              <select
                id="book-category-select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {BOOK_CATEGORIES.filter((c) => c !== 'Semua').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {errors.category && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.category}</p>}
            </div>

            <div>
              <label
                htmlFor="book-publisher-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Penerbit
              </label>
              <input
                id="book-publisher-input"
                type="text"
                value={form.publisher}
                onChange={(e) => setForm({ ...form, publisher: e.target.value })}
                placeholder="Contoh: Pustaka Stoik"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.publisher && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.publisher}</p>}
            </div>

            <div>
              <label
                htmlFor="book-year-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Tahun Terbit
              </label>
              <input
                id="book-year-input"
                type="number"
                value={form.publishYear}
                onChange={(e) => setForm({ ...form, publishYear: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.publishYear && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.publishYear}</p>}
            </div>

            <div>
              <label
                htmlFor="book-pages-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Jumlah Halaman
              </label>
              <input
                id="book-pages-input"
                type="number"
                value={form.pages}
                onChange={(e) => setForm({ ...form, pages: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.pages && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.pages}</p>}
            </div>

            <div>
              <label
                htmlFor="book-shelf-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Kode Rak
              </label>
              <input
                id="book-shelf-input"
                type="text"
                value={form.shelfCode}
                onChange={(e) => setForm({ ...form, shelfCode: e.target.value })}
                placeholder="A-04"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.shelfCode && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.shelfCode}</p>}
            </div>

            <div>
              <label
                htmlFor="book-cover-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Gaya Sampul Editorial
              </label>
              <select
                id="book-cover-select"
                value={form.coverUrl}
                onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {COVER_PRESETS.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="book-total-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Total Eksemplar
              </label>
              <input
                id="book-total-input"
                type="number"
                value={form.totalCopies}
                onChange={(e) => setForm({ ...form, totalCopies: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.totalCopies && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.totalCopies}</p>}
            </div>

            <div>
              <label
                htmlFor="book-avail-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Eksemplar Tersedia
              </label>
              <input
                id="book-avail-input"
                type="number"
                value={form.availableCopies}
                onChange={(e) => setForm({ ...form, availableCopies: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.availableCopies && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.availableCopies}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="book-synopsis-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Sinopsis Singkat
              </label>
              <textarea
                id="book-synopsis-input"
                rows={3}
                value={form.synopsis}
                onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
                placeholder="Ringkasan isi buku..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.synopsis && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.synopsis}</p>}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Menyimpan...' : editingBook ? 'Simpan Perubahan' : 'Simpan Buku'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
