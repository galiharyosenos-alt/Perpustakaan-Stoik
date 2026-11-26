import type { Book } from '../types/library';

export interface SeoMetadataState {
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
  jsonLd: Record<string, unknown>;
}

export function buildBookSchema(book: Book, baseUrl = ''): Record<string, unknown> {
  return {
    '@type': 'Book',
    name: book.title,
    author: {
      '@type': 'Person',
      name: book.author,
    },
    isbn: book.isbn,
    bookEdition: book.edition,
    numberOfPages: book.pages,
    inLanguage: book.language,
    datePublished: String(book.publishYear),
    publisher: {
      '@type': 'Organization',
      name: book.publisher,
    },
    genre: book.category,
    keywords: book.keywords.join(', '),
    description: book.synopsis,
    url: baseUrl ? `${baseUrl}?buku=${encodeURIComponent(book.slug)}` : `?buku=${encodeURIComponent(book.slug)}`,
    offers: {
      '@type': 'Offer',
      availability:
        book.availableCopies > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      price: '0',
      priceCurrency: 'IDR',
    },
  };
}

export function buildSeoState(params: {
  query: string;
  category: string;
  selectedBook: Book | null;
  matchedBooks: Book[];
  originUrl: string;
  pathname: string;
  search: string;
}): SeoMetadataState {
  const baseUrl = `${params.originUrl}${params.pathname}`;
  const canonicalUrl = `${baseUrl}${params.search}`;

  if (params.selectedBook) {
    const b = params.selectedBook;
    return {
      title: `${b.title} – ${b.author} | Perpustakaan Stoik`,
      description: `${b.synopsis.slice(0, 145).trim()}... Tersedia ${b.availableCopies}/${b.totalCopies} eksemplar di Perpustakaan Stoik.`,
      keywords: [b.title, b.author, b.category, ...b.keywords, b.isbn].join(', '),
      canonicalUrl: `${baseUrl}?buku=${encodeURIComponent(b.slug)}`,
      jsonLd: {
        '@context': 'https://schema.org',
        ...buildBookSchema(b, baseUrl),
      },
    };
  }

  const trimmedQuery = params.query.trim();
  if (trimmedQuery) {
    return {
      title: `Cari "${trimmedQuery}" di OPAC – Perpustakaan Stoik`,
      description: `Menampilkan ${params.matchedBooks.length} koleksi untuk pencarian "${trimmedQuery}" berdasarkan judul, penulis, atau tema di Perpustakaan Stoik.`,
      keywords: `${trimmedQuery}, OPAC Perpustakaan Stoik, katalog buku, ${params.category}`,
      canonicalUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'SearchResultsPage',
        name: `Hasil OPAC: ${trimmedQuery}`,
        url: canonicalUrl,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: params.matchedBooks.length,
          itemListElement: params.matchedBooks.slice(0, 10).map((book, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            item: buildBookSchema(book, baseUrl),
          })),
        },
      },
    };
  }

  const categorySuffix = params.category !== 'Semua' ? ` · ${params.category}` : '';
  return {
    title: `Perpustakaan Stoik – OPAC & Literasi Digital${categorySuffix}`,
    description:
      'Cari koleksi buku filsafat Stoik, sastra klasik, dan literatur digital berdasarkan judul, penulis, atau tema di OPAC Perpustakaan Stoik.',
    keywords: 'OPAC, Perpustakaan Stoik, filsafat stoik, peminjaman buku online, literasi digital',
    canonicalUrl,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Library',
      name: 'Perpustakaan Stoik',
      url: baseUrl,
      inLanguage: 'id',
      description:
        'Perpustakaan digital berbasis OPAC dengan peminjaman online, manajemen inventaris, dan pelaporan sirkulasi real-time.',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${baseUrl}?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
      hasPart: params.matchedBooks.slice(0, 10).map((book) => buildBookSchema(book, baseUrl)),
    },
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applyDocumentSeo(seo: SeoMetadataState): void {
  if (typeof document === 'undefined') return;

  document.title = seo.title;
  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'keywords', seo.keywords);
  upsertMeta('property', 'og:title', seo.title);
  upsertMeta('property', 'og:description', seo.description);
  upsertMeta('property', 'og:url', seo.canonicalUrl);
  upsertMeta('name', 'twitter:title', seo.title);
  upsertMeta('name', 'twitter:description', seo.description);

  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', seo.canonicalUrl);

  let ldScript = document.getElementById('stoik-dynamic-jsonld') as HTMLScriptElement | null;
  if (!ldScript) {
    ldScript = document.createElement('script');
    ldScript.id = 'stoik-dynamic-jsonld';
    ldScript.type = 'application/ld+json';
    document.head.appendChild(ldScript);
  }
  ldScript.textContent = JSON.stringify(seo.jsonLd);
}
