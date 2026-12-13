import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookCoverCard } from '../components/BookCoverCard';
import { LookForRecommendation } from '../components/LookForRecommendation';
import {
  ApiError,
  searchBooksApi,
  type BookItem,
  type BookOrderBy,
} from '../lib/api';

const MAX_RESULTS = 24;

const SUBJECT_OPTIONS = [
  { label: 'All Subjects', value: '' },
  { label: 'Fiction', value: 'fiction' },
  { label: 'Science', value: 'science' },
  { label: 'History', value: 'history' },
  { label: 'Philosophy', value: 'philosophy' },
  { label: 'Computers', value: 'computers' },
  { label: 'Fantasy', value: 'fantasy' },
  { label: 'Biography', value: 'biography' },
] as const;

const ORDER_OPTIONS: ReadonlyArray<{ label: string; value: BookOrderBy }> = [
  { label: 'Relevance', value: 'relevance' },
  { label: 'Newest', value: 'newest' },
];

const SKELETON_INDICES = Array.from({ length: 12 }, (_, index) => index);

function parseStartIndex(raw: string | null): number {
  if (!raw) {
    return 0;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return parsed;
}

function parseOrderBy(raw: string | null): BookOrderBy {
  return raw === 'newest' ? 'newest' : 'relevance';
}

export function BooksPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const subject = searchParams.get('subject') ?? '';
  const orderBy = parseOrderBy(searchParams.get('orderBy'));
  const startIndex = parseStartIndex(searchParams.get('startIndex'));

  const [searchInput, setSearchInput] = useState(q);
  const [items, setItems] = useState<BookItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    void searchBooksApi(
      {
        q: q || undefined,
        subject: subject || undefined,
        orderBy,
        startIndex,
        maxResults: MAX_RESULTS,
      },
      controller.signal,
    )
      .then((response) => {
        setItems(response.items);
        setHasMore(response.hasMore);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Unable to load books from the catalog.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [q, subject, orderBy, startIndex, reloadNonce]);

  const updateParams = useCallback(
    (updates: {
      q?: string;
      subject?: string;
      orderBy?: BookOrderBy;
      startIndex?: number;
    }) => {
      const next = new URLSearchParams();
      const nextQ = updates.q !== undefined ? updates.q.trim() : q.trim();
      const nextSubject = updates.subject !== undefined ? updates.subject : subject;
      const nextOrder = updates.orderBy !== undefined ? updates.orderBy : orderBy;
      const nextStart = updates.startIndex !== undefined ? updates.startIndex : 0;

      if (nextQ) {
        next.set('q', nextQ);
      }
      if (nextSubject) {
        next.set('subject', nextSubject);
      }
      if (nextOrder !== 'relevance') {
        next.set('orderBy', nextOrder);
      }
      if (nextStart > 0) {
        next.set('startIndex', String(nextStart));
      }

      setSearchParams(next);
    },
    [q, subject, orderBy, setSearchParams],
  );

  const handleSearchSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      updateParams({ q: searchInput, startIndex: 0 });
    },
    [searchInput, updateParams],
  );

  const handleClearSearch = useCallback(() => {
    setSearchInput('');
    updateParams({ q: '', startIndex: 0 });
  }, [updateParams]);

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  const handlePageChange = useCallback(
    (nextStartIndex: number) => {
      updateParams({ startIndex: Math.max(0, nextStartIndex) });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [updateParams],
  );

  const currentPage = Math.floor(startIndex / MAX_RESULTS) + 1;
  const activeSubjectLabel = useMemo(
    () => SUBJECT_OPTIONS.find((option) => option.value === subject)?.label ?? 'All Subjects',
    [subject],
  );

  return (
    <section className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-vaca-border pb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-vaca-muted uppercase">
              Browse By
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-vaca-white">
              {q ? `Results for "${q}"` : subject ? `${activeSubjectLabel} Books` : 'Book Catalog'}
            </h1>
          </div>

          <p className="text-xs text-vaca-subtle">
            Page <span className="font-semibold text-vaca-text">{currentPage}</span>
          </p>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-subject"
                className="text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
              >
                Subject
              </label>
              <select
                id="filter-subject"
                value={subject}
                onChange={(event) =>
                  updateParams({ subject: event.target.value, startIndex: 0 })
                }
                className="cursor-pointer rounded border border-vaca-border bg-vaca-surface px-3 py-1.5 text-xs font-medium text-vaca-white focus:border-vaca-green focus:outline-none"
              >
                {SUBJECT_OPTIONS.map((option) => (
                  <option key={option.value || 'all'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-order"
                className="text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
              >
                Sort
              </label>
              <select
                id="filter-order"
                value={orderBy}
                onChange={(event) =>
                  updateParams({
                    orderBy: event.target.value as BookOrderBy,
                    startIndex: 0,
                  })
                }
                className="cursor-pointer rounded border border-vaca-border bg-vaca-surface px-3 py-1.5 text-xs font-medium text-vaca-white focus:border-vaca-green focus:outline-none"
              >
                {ORDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <label htmlFor="catalog-search-input" className="sr-only">
              Filter catalog by title or author
            </label>
            <input
              id="catalog-search-input"
              type="text"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Title, author, or keyword..."
              className="w-full rounded border border-vaca-border bg-vaca-elevated px-3 py-1.5 text-xs text-vaca-white placeholder:text-vaca-subtle focus:border-vaca-green focus:outline-none sm:w-60"
            />
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded bg-vaca-green-cta px-3.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg"
            >
              Search
            </button>
            {q || searchInput ? (
              <button
                type="button"
                onClick={handleClearSearch}
                className="shrink-0 cursor-pointer rounded border border-vaca-border px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.08em] text-vaca-muted uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
              >
                Clear
              </button>
            ) : null}
          </form>
        </div>
      </div>

      <LookForRecommendation />

      {error ? (
        <div
          role="alert"
          className="mt-8 rounded-md border border-vaca-red/50 bg-vaca-surface p-6 text-center"
        >
          <p className="text-sm font-medium text-vaca-white">Could not load the book catalog</p>
          <p className="mt-1 text-xs text-vaca-muted">{error}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((value) => value + 1)}
            className="mt-4 cursor-pointer rounded bg-vaca-green-cta px-4 py-2 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg"
          >
            Retry
          </button>
        </div>
      ) : isLoading ? (
        <div
          aria-label="Loading books"
          className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
        >
          {SKELETON_INDICES.map((index) => (
            <div
              key={index}
              className="aspect-[2/3] animate-pulse rounded-[4px] border border-vaca-elevated bg-vaca-surface"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-md border border-vaca-elevated bg-vaca-surface p-10 text-center">
          <p className="font-serif text-xl text-vaca-white">No books matched your filter.</p>
          <p className="mt-2 text-xs text-vaca-muted">
            Try a different title, author, or subject category.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-5 cursor-pointer rounded border border-vaca-border px-4 py-2 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((book, index) => (
              <BookCoverCard key={book.id} book={book} priority={index < 6} />
            ))}
          </div>

          <div className="mt-10 flex items-center justify-between border-t border-vaca-elevated pt-5">
            <button
              type="button"
              disabled={startIndex === 0}
              onClick={() => handlePageChange(startIndex - MAX_RESULTS)}
              className="cursor-pointer rounded border border-vaca-border px-4 py-2 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <span className="text-xs text-vaca-muted">
              Showing {startIndex + 1}–{startIndex + items.length}
            </span>

            <button
              type="button"
              disabled={!hasMore}
              onClick={() => handlePageChange(startIndex + MAX_RESULTS)}
              className="cursor-pointer rounded border border-vaca-border px-4 py-2 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
