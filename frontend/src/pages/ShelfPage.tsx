import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookCoverVisual } from '../components/BookCoverCard';
import {
  ApiError,
  deleteShelfEntryApi,
  getShelfApi,
  updateShelfEntryApi,
  type BookEntry,
  type ReadingStatus,
} from '../lib/api';

type ShelfFilter = 'ALL' | ReadingStatus;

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

const FILTER_TABS: ReadonlyArray<{ value: ShelfFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'WANT_TO_READ', label: 'Want to Read' },
  { value: 'READING', label: 'Reading' },
  { value: 'FINISHED', label: 'Finished' },
];

function formatUpdatedDate(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) {
    return isoValue;
  }
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function ShelfPage() {
  const [entries, setEntries] = useState<BookEntry[]>([]);
  const [activeFilter, setActiveFilter] = useState<ShelfFilter>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<ReadingStatus>('WANT_TO_READ');
  const [editReview, setEditReview] = useState('');
  const [isSavingId, setIsSavingId] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    void getShelfApi(undefined, controller.signal)
      .then((response) => {
        setEntries(response.items);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Unable to load your bookshelf.');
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
  }, [reloadNonce]);

  const counts = useMemo(() => {
    const result: Record<ShelfFilter, number> = {
      ALL: entries.length,
      WANT_TO_READ: 0,
      READING: 0,
      FINISHED: 0,
    };
    for (const entry of entries) {
      result[entry.status] += 1;
    }
    return result;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (activeFilter === 'ALL') {
      return entries;
    }
    return entries.filter((entry) => entry.status === activeFilter);
  }, [entries, activeFilter]);

  const startEditing = (entry: BookEntry) => {
    setActionError(null);
    setConfirmDeleteId(null);
    setEditingId(entry.id);
    setEditStatus(entry.status);
    setEditReview(entry.review ?? '');
  };

  const cancelEditing = () => {
    setEditingId(null);
    setActionError(null);
  };

  const handleSaveEdit = async (event: FormEvent<HTMLFormElement>, entryId: string) => {
    event.preventDefault();
    setIsSavingId(entryId);
    setActionError(null);

    const trimmedReview = editReview.trim();
    try {
      const updated = await updateShelfEntryApi(entryId, {
        status: editStatus,
        review: trimmedReview.length > 0 ? trimmedReview : null,
      });
      setEntries((prev) =>
        prev.map((item) => (item.id === entryId ? updated : item)),
      );
      setEditingId(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
      } else {
        setActionError('Could not save changes to this bookshelf entry.');
      }
    } finally {
      setIsSavingId(null);
    }
  };

  const handleDelete = async (entryId: string) => {
    setIsDeletingId(entryId);
    setActionError(null);

    try {
      await deleteShelfEntryApi(entryId);
      setEntries((prev) => prev.filter((item) => item.id !== entryId));
      setConfirmDeleteId(null);
      if (editingId === entryId) {
        setEditingId(null);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
      } else {
        setActionError('Could not delete this bookshelf entry.');
      }
    } finally {
      setIsDeletingId(null);
    }
  };

  return (
    <section className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-vaca-border pb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-vaca-muted uppercase">
              My Bookshelf
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-vaca-white">
              Reading Log
            </h1>
          </div>

          <Link
            to="/books"
            className="rounded bg-vaca-green-cta px-3.5 py-2 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg"
          >
            Browse Books
          </Link>
        </div>

        <div
          role="tablist"
          aria-label="Filter bookshelf by reading status"
          className="flex flex-wrap items-center gap-2"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab.value)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-vaca-green bg-vaca-green/15 text-vaca-white'
                    : 'border-vaca-elevated bg-vaca-surface text-vaca-muted hover:border-vaca-border hover:text-vaca-white'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    isActive
                      ? 'bg-vaca-green/25 text-vaca-green'
                      : 'bg-vaca-elevated text-vaca-subtle'
                  }`}
                >
                  {counts[tab.value]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="mt-6 rounded border border-vaca-red/50 bg-vaca-red/10 px-4 py-3 text-sm text-vaca-text"
        >
          {actionError}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-8 rounded-md border border-vaca-red/50 bg-vaca-surface p-8 text-center"
        >
          <p className="text-sm font-medium text-vaca-white">Could not load your bookshelf</p>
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
        <div aria-label="Loading bookshelf" className="mt-8 space-y-4">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-40 animate-pulse rounded-md border border-vaca-elevated bg-vaca-surface"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="mt-8 rounded-md border border-vaca-elevated bg-vaca-surface p-10 text-center">
          <p className="font-serif text-2xl text-vaca-white">Your bookshelf is empty.</p>
          <p className="mt-2 text-xs text-vaca-muted">
            Explore the Vaca catalog and save books with your reading status and notes.
          </p>
          <Link
            to="/books"
            className="mt-5 inline-block rounded bg-vaca-green-cta px-4 py-2 text-[11px] font-bold tracking-[0.12em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg"
          >
            Explore Catalog
          </Link>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="mt-8 rounded-md border border-vaca-elevated bg-vaca-surface p-10 text-center">
          <p className="font-serif text-xl text-vaca-white">
            No books marked as {STATUS_META[activeFilter as ReadingStatus].label}.
          </p>
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className="mt-4 cursor-pointer rounded border border-vaca-border px-4 py-2 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
          >
            Show All Books
          </button>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {filteredEntries.map((entry) => {
            const isEditing = editingId === entry.id;
            const isConfirmingDelete = confirmDeleteId === entry.id;
            const isSaving = isSavingId === entry.id;
            const isDeleting = isDeletingId === entry.id;

            return (
              <li
                key={entry.id}
                className="rounded-md border border-vaca-elevated bg-vaca-surface p-4 sm:p-5"
              >
                <div className="flex flex-col gap-5 sm:flex-row">
                  <Link
                    to={`/books/${encodeURIComponent(entry.googleBookId)}`}
                    className="group block w-24 shrink-0 self-start overflow-hidden rounded-[4px] bg-vaca-bg ring-1 ring-inset ring-white/12 transition-shadow hover:shadow-[0_0_0_2px_#00E054] sm:w-28"
                    aria-label={`View details for ${entry.title}`}
                  >
                    <div className="aspect-[2/3]">
                      <BookCoverVisual
                        title={entry.title}
                        authors={entry.authors}
                        publishedYear={entry.publishedYear}
                        thumbnailUrl={entry.thumbnailUrl}
                        size="grid"
                      />
                    </div>
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/books/${encodeURIComponent(entry.googleBookId)}`}
                          className="font-serif text-xl leading-snug font-semibold text-vaca-white transition-colors hover:text-vaca-green sm:text-2xl"
                        >
                          {entry.title}
                        </Link>
                        <p className="mt-1 text-xs text-vaca-muted">
                          {entry.authors.length > 0
                            ? entry.authors.join(', ')
                            : 'Unknown Author'}
                          {entry.publishedYear ? ` · ${entry.publishedYear}` : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase ${
                            STATUS_META[entry.status].badgeClass
                          }`}
                        >
                          {STATUS_META[entry.status].label}
                        </span>
                        <span className="text-[11px] text-vaca-subtle">
                          Updated {formatUpdatedDate(entry.updatedAt)}
                        </span>
                      </div>
                    </div>

                    {isEditing ? (
                      <form
                        onSubmit={(event) => void handleSaveEdit(event, entry.id)}
                        className="mt-4 space-y-3 border-t border-vaca-elevated pt-4"
                      >
                        <div
                          role="group"
                          aria-label="Edit reading status"
                          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                        >
                          {STATUS_OPTIONS.map((option) => {
                            const isSelected = editStatus === option;
                            return (
                              <button
                                key={option}
                                type="button"
                                onClick={() => setEditStatus(option)}
                                aria-pressed={isSelected}
                                className={`cursor-pointer rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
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

                        <div>
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor={`edit-review-${entry.id}`}
                              className="text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
                            >
                              Review / Notes
                            </label>
                            <span className="text-[11px] text-vaca-subtle">
                              {editReview.length} / 2000
                            </span>
                          </div>
                          <textarea
                            id={`edit-review-${entry.id}`}
                            rows={3}
                            maxLength={2000}
                            value={editReview}
                            onChange={(event) => setEditReview(event.target.value)}
                            placeholder="Add or clear your review notes..."
                            className="mt-1.5 w-full rounded border border-vaca-border bg-vaca-elevated px-3 py-2 text-sm text-vaca-white placeholder:text-vaca-subtle focus:border-vaca-green focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="submit"
                            disabled={isSaving}
                            className="cursor-pointer rounded bg-vaca-green-cta px-3.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isSaving ? 'Saving...' : 'Save Changes'}
                          </button>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={cancelEditing}
                            className="cursor-pointer rounded border border-vaca-border px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="mt-4 border-t border-vaca-elevated pt-3">
                          {entry.review ? (
                            <p className="whitespace-pre-line text-sm leading-relaxed text-vaca-text">
                              {entry.review}
                            </p>
                          ) : (
                            <p className="text-xs italic text-vaca-subtle">
                              No review notes added yet.
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => startEditing(entry)}
                            className="cursor-pointer rounded border border-vaca-border px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
                          >
                            Edit
                          </button>

                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-vaca-muted">Delete entry?</span>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => void handleDelete(entry.id)}
                                className="cursor-pointer rounded bg-vaca-red px-3 py-1.5 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer rounded border border-vaca-border px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              className="cursor-pointer rounded border border-vaca-red/50 px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-vaca-red uppercase transition-colors hover:bg-vaca-red hover:text-vaca-white"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
