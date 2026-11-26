import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, ImagePlus, Upload, X } from 'lucide-react';
import type { Book, BookFormInput } from '../types/library';
import { BOOK_CATEGORIES, COVER_PRESETS } from '../data/seedLibrary';
import { compressCoverImageFile } from '../utils/imageUpload';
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
  callNumber: '',
  category: 'Filsafat Stoik',
  keywordsText: '',
  publisher: '',
  publishYear: 2024,
  pages: 240,
  language: 'Indonesia',
  edition: 'Cetakan 1',
  shelfCode: '',
  synopsis: '',
  coverUrl: COVER_PRESETS[0].url,
  totalCopies: 3,
  availableCopies: 3,
};

export function BookFormModal({ isOpen, editingBook, onClose, onSubmit }: BookFormModalProps) {
  const [form, setForm] = useState<BookFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingBook) {
      setForm({
        title: editingBook.title,
        author: editingBook.author,
        isbn: editingBook.isbn,
        callNumber: editingBook.callNumber,
        category: editingBook.category,
        keywordsText: editingBook.keywords.join(', '),
        publisher: editingBook.publisher,
        publishYear: editingBook.publishYear,
        pages: editingBook.pages,
        language: editingBook.language,
        edition: editingBook.edition,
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
    setUploadError(null);
    setPreviewFailed(false);
  }, [editingBook, isOpen]);

  if (!isOpen) return null;

  const isUploadedDataUrl = form.coverUrl.startsWith('data:image/');
  const isPresetCover = COVER_PRESETS.some((p) => p.url === form.coverUrl);

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUploadingImage(true);
    try {
      const compressed = await compressCoverImageFile(file);
      setForm((prev) => ({ ...prev, coverUrl: compressed }));
      setPreviewFailed(false);
      setErrors((prev) => {
        const next = { ...prev };
        delete next.coverUrl;
        return next;
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal memproses gambar sampul.');
    } finally {
      setUploadingImage(false);
    }
  };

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
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-4">
          <div>
            <h2
              id="book-form-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              {editingBook ? 'Edit Koleksi, Gambar & Deskripsi Buku' : 'Tambah Koleksi Buku OPAC'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Perubahan metadata, gambar sampul, dan deskripsi langsung tersinkronisasi dengan katalog OPAC & SEO.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir buku"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* Cover Image Editor & Live Preview */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
            <div className="sm:col-span-4 flex flex-col items-center gap-2">
              <div className="w-full max-w-[160px] aspect-[3/4] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center">
                {form.coverUrl && !previewFailed ? (
                  <img
                    src={form.coverUrl}
                    alt={`Pratinjau sampul ${form.title || 'buku'}`}
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-3 text-center space-y-1 text-slate-400">
                    <BookOpen className="w-8 h-8 mx-auto" aria-hidden="true" />
                    <p className="text-[11px]">Pratinjau tidak tersedia</p>
                  </div>
                )}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Pratinjau Sampul Buku
              </span>
            </div>

            <div className="sm:col-span-8 space-y-3">
              <div>
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Edit Gambar Sampul Buku
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="book-cover-file-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleCoverFileChange}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 disabled:opacity-50 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    {uploadingImage ? 'Memproses...' : 'Unggah File Gambar'}
                  </button>

                  {isUploadedDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, coverUrl: COVER_PRESETS[0].url }));
                        setPreviewFailed(false);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Gunakan Sampul Bawaan
                    </button>
                  )}
                </div>
                {uploadError && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1">{uploadError}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="book-cover-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Atau Pilih Gaya Sampul Editorial
                </label>
                <select
                  id="book-cover-select"
                  value={isPresetCover ? form.coverUrl : '__custom__'}
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      setForm({ ...form, coverUrl: e.target.value });
                      setPreviewFailed(false);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {COVER_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                  {!isPresetCover && (
                    <option value="__custom__">
                      {isUploadedDataUrl ? 'Gambar Unggahan Lokal (Aktif)' : 'URL Gambar Kustom (Aktif)'}
                    </option>
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="book-cover-url-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  URL Gambar Sampul (HTTPS / Path Aset)
                </label>
                <input
                  id="book-cover-url-input"
                  type="url"
                  value={isUploadedDataUrl ? '' : form.coverUrl}
                  onChange={(e) => {
                    setForm({ ...form, coverUrl: e.target.value });
                    setPreviewFailed(false);
                  }}
                  placeholder={
                    isUploadedDataUrl
                      ? 'Gambar unggahan lokal sedang aktif (atau tempel URL gambar baru di sini)'
                      : 'https://contoh.com/sampul-buku.jpg'
                  }
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                {errors.coverUrl && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.coverUrl}</p>
                )}
              </div>
            </div>
          </div>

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
                htmlFor="book-callnumber-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Nomor Panggil OPAC (DDC)
              </label>
              <input
                id="book-callnumber-input"
                type="text"
                value={form.callNumber}
                onChange={(e) => setForm({ ...form, callNumber: e.target.value })}
                placeholder="188 MAR m"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.callNumber && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.callNumber}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="book-category-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Koleksi / Kategori (Pilih atau Ketik Baru)
              </label>
              <input
                id="book-category-input"
                list="book-category-presets"
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Filsafat Stoik"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              <datalist id="book-category-presets">
                {BOOK_CATEGORIES.filter((c) => c !== 'Semua').map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              {errors.category && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.category}</p>}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="book-keywords-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Kata Kunci Tema / SEO (pisahkan dengan koma)
              </label>
              <input
                id="book-keywords-input"
                type="text"
                value={form.keywordsText}
                onChange={(e) => setForm({ ...form, keywordsText: e.target.value })}
                placeholder="ketenangan batin, dikotomi kendali, pengendalian diri"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.keywordsText && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.keywordsText}</p>
              )}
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
                htmlFor="book-language-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Bahasa
              </label>
              <input
                id="book-language-input"
                type="text"
                value={form.language}
                onChange={(e) => setForm({ ...form, language: e.target.value })}
                placeholder="Indonesia"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.language && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.language}</p>}
            </div>

            <div>
              <label
                htmlFor="book-edition-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Edisi
              </label>
              <input
                id="book-edition-input"
                type="text"
                value={form.edition}
                onChange={(e) => setForm({ ...form, edition: e.target.value })}
                placeholder="Edisi Revisi"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {errors.edition && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.edition}</p>}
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
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="book-synopsis-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Deskripsi / Sinopsis Buku (Tampil di Detail OPAC & SEO)
                </label>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {form.synopsis.length} / 2000
                </span>
              </div>
              <textarea
                id="book-synopsis-input"
                rows={4}
                maxLength={2000}
                value={form.synopsis}
                onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
                placeholder="Tulis deskripsi lengkap isi buku, tema utama, dan manfaat pembacaan..."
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
              disabled={submitting || uploadingImage}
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
