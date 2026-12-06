import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookCoverVisual } from '../components/BookCoverCard';
import {
  ApiError,
  createShelfEntryApi,
  deleteShelfEntryApi,
  getBookByIdApi,
  getShelfApi,
  updateShelfEntryApi,
  type BookEntry,
  type BookItem,
  type ReadingStatus,
} from '../lib/api';
import { splitDescriptionParagraphs } from '../lib/utils';

const STATUS_META: Record<
  ReadingStatus,
  { label: string; badgeClass: string; activeButtonClass: string }
> = {
  WANT_TO_READ: {
    label: 'Want to Read',
    badgeClass: 'border-vaca-blue/40 bg-vaca-blue/15 text-vaca-blue',
    activeButtonClass: 'border-vaca-blue bg-vaca-blue/15 text-vaca-white',
  },
  READING: {
    label: 'Reading',
    badgeClass: 'border-vaca-orange/40 bg-vaca-orange/15 text-vaca-orange',
    activeButtonClass: 'border-vaca-orange bg-vaca-orange/15 text-vaca-white',
  },
  FINISHED: {
    label: 'Finished',
    badgeClass: 'border-vaca-green/40 bg-vaca-green/15 text-vaca-green',
    activeButtonClass: 'border-vaca-green bg-vaca-green/15 text-vaca-white',
  },
};

const STATUS_OPTIONS: ReadonlyArray<ReadingStatus> = [
  'WANT_TO_READ',
  'READING',
  'FINISHED',
];

export function BookDetailPage() {
  const { volumeId } = useParams<{ volumeId: string }>();

  const [book, setBook] = useState<BookItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [shelfEntry, setShelfEntry] = useState<BookEntry | null>(null);
  const [isShelfLoading, setIsShelfLoading] = useState(true);
  const [statusInput, setStatusInput] = useState<ReadingStatus>('WANT_TO_READ');
  const [reviewInput, setReviewInput] = useState('');
  const [isSavingShelf, setIsSavingShelf] = useState(false);
  const [isDeletingShelf, setIsDeletingShelf] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [shelfError, setShelfError] = useState<string | null>(null);
  const [shelfNotice, setShelfNotice] = useState<string | null>(null);

  const descriptionParagraphs = useMemo(
    () => splitDescriptionParagraphs(book?.description),
    [book?.description],
  );

  useEffect(() => {
    if (!volumeId) {
      setError('Invalid book identifier.');
      setIsLoading(false);
      setIsShelfLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    setIsShelfLoading(true);
    setShelfError(null);
    setShelfNotice(null);
    setConfirmRemove(false);

    void getBookByIdApi(volumeId, controller.signal)
      .then((result) => {
        setBook(result);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Unable to load book details.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    void getShelfApi(undefined, controller.signal)
      .then((response) => {
        const existing =
          response.items.find((entry) => entry.googleBookId === volumeId) ?? null;
        setShelfEntry(existing);
        if (existing) {
          setStatusInput(existing.status);
          setReviewInput(existing.review ?? '');
        } else {
          setStatusInput('WANT_TO_READ');
          setReviewInput('');
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiError) {
          setShelfError(err.message);
        } else {
          setShelfError('Unable to check bookshelf status.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsShelfLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [volumeId, reloadNonce]);

  const handleCreateEntry = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!book) {
        return;
      }

      setIsSavingShelf(true);
      setShelfError(null);
      setShelfNotice(null);

      try {
        const created = await createShelfEntryApi({
          googleBookId: book.id,
          title: book.title,
          authors: book.authors,
          thumbnailUrl: book.thumbnailUrl,
          publishedYear: book.publishedYear,
          status: statusInput,
          review: reviewInput,
        });
        setShelfEntry(created);
        setStatusInput(created.status);
        setReviewInput(created.review ?? '');
        setShelfNotice('Added to your bookshelf.');
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          try {
            const response = await getShelfApi();
            const existing =
              response.items.find((entry) => entry.googleBookId === book.id) ?? null;
            if (existing) {
              setShelfEntry(existing);
              setStatusInput(existing.status);
              setReviewInput(existing.review ?? '');
              setShelfNotice('This book was already on your shelf. Loaded your saved entry.');
              return;
            }
          } catch {
            // Fall through to showing conflict message
          }
          setShelfError('This book is already in your shelf.');
        } else if (err instanceof ApiError) {
          setShelfError(err.message);
        } else {
          setShelfError('Could not save this book to your shelf.');
        }
      } finally {
        setIsSavingShelf(false);
      }
    },
    [book, statusInput, reviewInput],
  );

  const handleUpdateEntry = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!shelfEntry) {
        return;
      }

      setIsSavingShelf(true);
      setShelfError(null);
      setShelfNotice(null);

      const trimmedReview = reviewInput.trim();
      try {
        const updated = await updateShelfEntryApi(shelfEntry.id, {
          status: statusInput,
          review: trimmedReview.length > 0 ? trimmedReview : null,
        });
        setShelfEntry(updated);
        setStatusInput(updated.status);
        setReviewInput(updated.review ?? '');
        setShelfNotice('Reading log updated.');
      } catch (err) {
        if (err instanceof ApiError) {
          setShelfError(err.message);
        } else {
          setShelfError('Could not update your reading log.');
        }
      } finally {
        setIsSavingShelf(false);
      }
    },
    [shelfEntry, statusInput, reviewInput],
  );

  const handleDeleteEntry = useCallback(async () => {
    if (!shelfEntry) {
      return;
    }

    setIsDeletingShelf(true);
    setShelfError(null);
    setShelfNotice(null);

    try {
      await deleteShelfEntryApi(shelfEntry.id);
      setShelfEntry(null);
      setStatusInput('WANT_TO_READ');
      setReviewInput('');
      setConfirmRemove(false);
      setShelfNotice('Removed from your bookshelf.');
    } catch (err) {
      if (err instanceof ApiError) {
        setShelfError(err.message);
      } else {
        setShelfError('Could not remove this book from your shelf.');
      }
    } finally {
      setIsDeletingShelf(false);
    }
  }, [shelfEntry]);

  return (
    <section className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          to="/books"
          className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] text-vaca-muted uppercase transition-colors hover:text-vaca-white"
        >
          <span aria-hidden="true">&larr;</span>
          Back to Books
        </Link>

        {shelfEntry ? (
          <Link
            to="/shelf"
            className="text-[11px] font-semibold tracking-[0.12em] text-vaca-blue uppercase transition-colors hover:underline"
          >
            View My Shelf &rarr;
          </Link>
        ) : null}
      </div>

      {isLoading ? (
        <div className="grid gap-8 md:grid-cols-[240px_1fr]">
          <div className="aspect-[2/3] animate-pulse rounded-[4px] border border-vaca-elevated bg-vaca-surface" />
          <div className="space-y-4">
            <div className="h-4 w-32 animate-pulse rounded bg-vaca-surface" />
            <div className="h-10 w-3/4 animate-pulse rounded bg-vaca-surface" />
            <div className="h-5 w-1/2 animate-pulse rounded bg-vaca-surface" />
            <div className="mt-6 space-y-2.5">
              <div className="h-4 w-full animate-pulse rounded bg-vaca-surface" />
              <div className="h-4 w-full animate-pulse rounded bg-vaca-surface" />
              <div className="h-4 w-4/5 animate-pulse rounded bg-vaca-surface" />
            </div>
          </div>
        </div>
      ) : error || !book ? (
        <div
          role="alert"
          className="rounded-md border border-vaca-red/50 bg-vaca-surface p-8 text-center"
        >
          <p className="font-serif text-xl text-vaca-white">Could not load this edition</p>
          <p className="mt-2 text-xs text-vaca-muted">{error ?? 'Book not found.'}</p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setReloadNonce((value) => value + 1)}
              className="cursor-pointer rounded bg-vaca-green-cta px-4 py-2 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg"
            >
              Retry
            </button>
            <Link
              to="/books"
              className="rounded border border-vaca-border px-4 py-2 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
            >
              Return to Catalog
            </Link>
          </div>
        </div>
      ) : (
        <article className="grid gap-8 md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr]">
          <div className="space-y-4">
            <div className="aspect-[2/3] overflow-hidden rounded-[4px] bg-vaca-surface ring-1 ring-inset ring-white/12 shadow-2xl">
              <BookCoverVisual
                title={book.title}
                authors={book.authors}
                publishedYear={book.publishedYear}
                thumbnailUrl={book.thumbnailUrl}
                size="detail"
                priority
              />
            </div>

            <dl className="divide-y divide-vaca-elevated rounded-md border border-vaca-elevated bg-vaca-surface px-4 py-1 text-xs">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[10px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
                  Published
                </dt>
                <dd className="font-medium text-vaca-white">{book.publishedYear ?? '—'}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[10px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
                  Pages
                </dt>
                <dd className="font-medium text-vaca-white">
                  {book.pageCount !== null ? `${book.pageCount}` : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="shrink-0 text-[10px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
                  ISBN
                </dt>
                <dd className="truncate font-mono text-[11px] text-vaca-text">
                  {book.isbn ?? '—'}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <div className="border-b border-vaca-border pb-4">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-vaca-muted uppercase">
                Book Details
              </p>
              <h1 className="mt-1.5 font-serif text-3xl leading-tight font-semibold tracking-tight text-vaca-white sm:text-4xl">
                {book.title}
              </h1>
              {book.subtitle ? (
                <p className="mt-1.5 font-serif text-lg italic text-vaca-muted">{book.subtitle}</p>
              ) : null}

              <p className="mt-3 text-sm text-vaca-text">
                <span className="text-vaca-muted">by </span>
                <span className="font-semibold text-vaca-white">
                  {book.authors.length > 0 ? book.authors.join(', ') : 'Unknown Author'}
                </span>
                {book.publishedYear ? (
                  <span className="text-vaca-muted"> · {book.publishedYear}</span>
                ) : null}
              </p>
            </div>

            {book.categories.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {book.categories.map((category) => (
                  <span
                    key={category}
                    className="rounded border border-vaca-elevated bg-vaca-surface px-2.5 py-1 text-[11px] font-medium text-vaca-muted"
                  >
                    {category}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="mt-7">
              <h2 className="border-b border-vaca-elevated pb-2 text-[11px] font-semibold tracking-[0.12em] text-vaca-muted uppercase">
                Synopsis
              </h2>
              <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-vaca-text">
                {descriptionParagraphs.length > 0 ? (
                  descriptionParagraphs.map((paragraph, index) => (
                    <p key={`${book.id}-p-${index}`}>{paragraph}</p>
                  ))
                ) : (
                  <p className="italic text-vaca-subtle">
                    No synopsis is available for this edition.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-9 rounded-md border border-vaca-elevated bg-vaca-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-vaca-border pb-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-vaca-muted uppercase">
                    Your Reading Log
                  </p>
                  <p className="mt-0.5 text-xs text-vaca-subtle">
                    {shelfEntry
                      ? 'Saved in your personal PostgreSQL bookshelf.'
                      : 'Track your reading status and write personal notes.'}
                  </p>
                </div>

                {shelfEntry ? (
                  <span
                    className={`rounded-full border px-3 py-1 text-[10px] font-semibold tracking-[0.1em] uppercase ${
                      STATUS_META[shelfEntry.status].badgeClass
                    }`}
                  >
                    {STATUS_META[shelfEntry.status].label}
                  </span>
                ) : null}
              </div>

              {shelfNotice ? (
                <div
                  role="status"
                  className="mt-4 rounded border border-vaca-green/40 bg-vaca-green/10 px-3.5 py-2.5 text-xs text-vaca-text"
                >
                  {shelfNotice}
                </div>
              ) : null}

              {shelfError ? (
                <div
                  role="alert"
                  className="mt-4 rounded border border-vaca-red/50 bg-vaca-red/10 px-3.5 py-2.5 text-xs text-vaca-text"
                >
                  {shelfError}
                </div>
              ) : null}

              {isShelfLoading ? (
                <div className="mt-5 space-y-3">
                  <div className="h-9 w-full animate-pulse rounded bg-vaca-elevated" />
                  <div className="h-24 w-full animate-pulse rounded bg-vaca-elevated" />
                </div>
              ) : (
                <form
                  onSubmit={shelfEntry ? handleUpdateEntry : handleCreateEntry}
                  className="mt-5 space-y-4"
                >
                  <div>
                    <span className="block text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
                      Reading Status
                    </span>
                    <div
                      role="group"
                      aria-label="Reading status"
                      className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3"
                    >
                      {STATUS_OPTIONS.map((option) => {
                        const isSelected = statusInput === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setStatusInput(option)}
                            aria-pressed={isSelected}
                            className={`cursor-pointer rounded border px-3 py-2 text-xs font-semibold transition-colors ${
                              isSelected
                                ? STATUS_META[option].activeButtonClass
                                : 'border-vaca-elevated bg-vaca-bg/60 text-vaca-muted hover:border-vaca-border hover:text-vaca-white'
                            }`}
                          >
                            {STATUS_META[option].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="book-detail-review"
                        className="text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
                      >
                        Review / Notes (Optional)
                      </label>
                      <span className="text-[11px] text-vaca-subtle">
                        {reviewInput.length} / 2000
                      </span>
                    </div>
                    <textarea
                      id="book-detail-review"
                      rows={4}
                      maxLength={2000}
                      value={reviewInput}
                      onChange={(event) => setReviewInput(event.target.value)}
                      placeholder="Write your thoughts, favorite quotes, or reading notes..."
                      className="mt-1.5 w-full rounded border border-vaca-border bg-vaca-elevated px-3.5 py-2.5 text-sm text-vaca-white placeholder:text-vaca-subtle focus:border-vaca-green focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={isSavingShelf || isDeletingShelf}
                        className="cursor-pointer rounded bg-vaca-green-cta px-4 py-2 text-[11px] font-bold tracking-[0.12em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSavingShelf
                          ? 'Saving...'
                          : shelfEntry
                            ? 'Save Changes'
                            : '+ Save to Shelf'}
                      </button>

                      {shelfEntry ? (
                        <Link
                          to="/shelf"
                          className="text-xs font-medium text-vaca-blue hover:underline"
                        >
                          Open My Shelf
                        </Link>
                      ) : null}
                    </div>

                    {shelfEntry ? (
                      confirmRemove ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-vaca-muted">Remove entry?</span>
                          <button
                            type="button"
                            disabled={isDeletingShelf}
                            onClick={() => void handleDeleteEntry()}
                            className="cursor-pointer rounded bg-vaca-red px-3 py-1.5 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isDeletingShelf ? 'Removing...' : 'Confirm Remove'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeletingShelf}
                            onClick={() => setConfirmRemove(false)}
                            className="cursor-pointer rounded border border-vaca-border px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isSavingShelf}
                          onClick={() => setConfirmRemove(true)}
                          className="cursor-pointer rounded border border-vaca-red/50 px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-vaca-red uppercase transition-colors hover:bg-vaca-red hover:text-vaca-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Remove from Shelf
                        </button>
                      )
                    ) : null}
                  </div>
                </form>
              )}
            </div>
          </div>
        </article>
      )}
    </section>
  );
}
