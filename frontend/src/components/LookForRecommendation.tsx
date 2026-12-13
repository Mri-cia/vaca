import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookCoverVisual } from './BookCoverCard';
import {
  ApiError,
  createShelfEntryApi,
  recommendBookApi,
  type AiRecommendationResponse,
  type ApiErrorSource,
  type ReadingStatus,
  type RecommendGenre,
} from '../lib/api';

const GENRE_OPTIONS: ReadonlyArray<{ label: string; value: RecommendGenre }> = [
  { label: 'Random', value: 'random' },
  { label: 'Fiction', value: 'fiction' },
  { label: 'Science', value: 'science' },
  { label: 'History', value: 'history' },
  { label: 'Philosophy', value: 'philosophy' },
  { label: 'Computers', value: 'computers' },
  { label: 'Fantasy', value: 'fantasy' },
  { label: 'Biography', value: 'biography' },
];

const STATUS_OPTIONS: ReadonlyArray<{
  value: ReadingStatus;
  label: string;
  activeClass: string;
}> = [
  {
    value: 'WANT_TO_READ',
    label: 'Want to Read',
    activeClass: 'border-vaca-blue bg-vaca-blue/15 text-vaca-white',
  },
  {
    value: 'READING',
    label: 'Reading',
    activeClass: 'border-vaca-orange bg-vaca-orange/15 text-vaca-white',
  },
  {
    value: 'FINISHED',
    label: 'Finished',
    activeClass: 'border-vaca-green bg-vaca-green/15 text-vaca-white',
  },
];

interface FeedbackState {
  tone: 'success' | 'error';
  label: string;
  message: string;
  code?: string;
}

function summarizeSynopsis(description: string | null | undefined, maxWords = 20): string {
  if (!description) {
    return 'No short synopsis available for this edition.';
  }

  const collapsed = description.replace(/\s+/g, ' ').trim();
  if (!collapsed) {
    return 'No short synopsis available for this edition.';
  }

  const words = collapsed.split(' ');
  if (words.length <= maxWords) {
    return collapsed;
  }

  const trimmed = words.slice(0, maxWords).join(' ').replace(/[,;:\-]+$/, '');
  return `${trimmed}...`;
}

function classifyErrorFeedback(
  err: unknown,
  context: 'recommend' | 'save',
): FeedbackState {
  if (err instanceof ApiError) {
    const source: ApiErrorSource | undefined = err.source;
    const code = err.code;

    if (err.status === 0 || code === 'API_UNREACHABLE') {
      return {
        tone: 'error',
        label: 'Connection',
        message: err.message,
        code: code ?? 'API_UNREACHABLE',
      };
    }

    if (source === 'ai') {
      return {
        tone: 'error',
        label: 'AI Service',
        message: err.message,
        code: code ?? 'AI_SERVICE_ERROR',
      };
    }

    if (source === 'database') {
      return {
        tone: 'error',
        label: 'Shelf Data',
        message: err.message,
        code: code ?? 'SHELF_READ_ERROR',
      };
    }

    if (code === 'CATALOG_NO_MATCH' || code === 'CATALOG_UPSTREAM_ERROR') {
      return {
        tone: 'error',
        label: 'Catalog Match',
        message: err.message,
        code,
      };
    }

    if (context === 'save') {
      if (err.status === 409) {
        return {
          tone: 'error',
          label: 'Already Saved',
          message: err.message,
          code: code ?? 'SHELF_DUPLICATE',
        };
      }
      if (err.status >= 500) {
        return {
          tone: 'error',
          label: 'Shelf Data',
          message: 'Could not save this book to your shelf right now. Please try again.',
          code: code ?? 'SHELF_SAVE_ERROR',
        };
      }
    }

    return {
      tone: 'error',
      label: 'Request Failed',
      message: err.message,
      code: code ?? `HTTP_${err.status}`,
    };
  }

  return {
    tone: 'error',
    label: 'Request Failed',
    message:
      context === 'save'
        ? 'Could not save this book to your shelf right now. Please try again.'
        : 'Something went wrong while looking for a recommendation. Please try again.',
    code: context === 'save' ? 'SHELF_SAVE_ERROR' : 'CLIENT_UNEXPECTED_ERROR',
  };
}

export function LookForRecommendation() {
  const [note, setNote] = useState('');
  const [genre, setGenre] = useState<RecommendGenre>('random');
  const [excludeShelf, setExcludeShelf] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [recommendation, setRecommendation] =
    useState<AiRecommendationResponse | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const [draftStatus, setDraftStatus] = useState<ReadingStatus>('WANT_TO_READ');
  const [isSaving, setIsSaving] = useState(false);
  const [savedEntryId, setSavedEntryId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      setFeedback(null);
      setSavedEntryId(null);
      setDraftStatus('WANT_TO_READ');

      try {
        const result = await recommendBookApi(
          {
            genre,
            note: note.trim() || undefined,
            excludeShelf,
          },
          controller.signal,
        );

        if (controller.signal.aborted) {
          return;
        }

        setRecommendation(result);
        setFeedback({
          tone: 'success',
          label: 'Draft Ready',
          message: result.usedFallback
            ? 'Recommendation generated with safe fallback normalization. Review the draft below before saving to your shelf.'
            : 'Verified book recommendation ready as a draft. Click "Confirm & Add to My Shelf" to save it.',
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setRecommendation(null);
        setFeedback(classifyErrorFeedback(err, 'recommend'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [genre, note, excludeShelf],
  );

  const handleConfirmSave = useCallback(async () => {
    if (!recommendation || isSaving || savedEntryId) {
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    const { book } = recommendation;
    try {
      const created = await createShelfEntryApi({
        googleBookId: book.id,
        title: book.title,
        authors: book.authors,
        thumbnailUrl: book.thumbnailUrl,
        publishedYear: book.publishedYear,
        status: draftStatus,
      });

      setSavedEntryId(created.id);
      setFeedback({
        tone: 'success',
        label: 'Saved',
        message: `"${created.title}" has been added to your bookshelf.`,
      });
    } catch (err) {
      setFeedback(classifyErrorFeedback(err, 'save'));
    } finally {
      setIsSaving(false);
    }
  }, [recommendation, isSaving, savedEntryId, draftStatus]);

  const handleDiscardDraft = useCallback(() => {
    setRecommendation(null);
    setSavedEntryId(null);
    setFeedback(null);
  }, []);

  return (
    <div
      aria-labelledby="look-for-recommendation-heading"
      className="mt-6 rounded-md border border-vaca-border bg-vaca-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-vaca-elevated pb-3.5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-vaca-green uppercase">
            AI Book Discovery
          </p>
          <h2
            id="look-for-recommendation-heading"
            className="mt-1 font-serif text-2xl font-semibold tracking-tight text-vaca-white"
          >
            Look For Recommendation
          </h2>
          <p className="mt-1 text-xs text-vaca-muted">
            Uses your reading shelf (or the chosen genre if your shelf is empty) to suggest a
            catalog-verified title as a draft.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_auto] md:items-end"
      >
        <div>
          <label
            htmlFor="ai-recommend-note"
            className="block text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
          >
            Preference / Mood (Optional)
          </label>
          <input
            id="ai-recommend-note"
            type="text"
            maxLength={300}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={isLoading}
            placeholder="e.g., fast-paced sci-fi, cozy mystery, or leave blank..."
            className="mt-1.5 w-full rounded border border-vaca-border bg-vaca-elevated px-3 py-2 text-xs text-vaca-white placeholder:text-vaca-subtle focus:border-vaca-green focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="ai-recommend-genre"
            className="block text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
          >
            Genre
          </label>
          <select
            id="ai-recommend-genre"
            value={genre}
            onChange={(event) => setGenre(event.target.value as RecommendGenre)}
            disabled={isLoading}
            className="mt-1.5 w-full cursor-pointer rounded border border-vaca-border bg-vaca-elevated px-3 py-2 text-xs font-medium text-vaca-white focus:border-vaca-green focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {GENRE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex h-[34px] cursor-pointer items-center justify-center gap-2 rounded bg-vaca-green-cta px-4 text-[11px] font-bold tracking-[0.12em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-vaca-white/30 border-t-vaca-white"
              />
              Looking...
            </>
          ) : (
            'Look for me'
          )}
        </button>

        <div className="md:col-span-3">
          <label
            htmlFor="ai-recommend-exclude-shelf"
            className="inline-flex cursor-pointer items-center gap-2 text-xs text-vaca-muted select-none"
          >
            <input
              id="ai-recommend-exclude-shelf"
              type="checkbox"
              checked={excludeShelf}
              onChange={(event) => setExcludeShelf(event.target.checked)}
              disabled={isLoading}
              className="h-3.5 w-3.5 cursor-pointer rounded border-vaca-border bg-vaca-elevated accent-vaca-green disabled:cursor-not-allowed disabled:opacity-60"
            />
            <span className="font-medium text-vaca-text">Exclude my shelf</span>
            <span className="text-[11px] text-vaca-subtle">
              (recommend using genre &amp; preference note only)
            </span>
          </label>
        </div>
      </form>

      {feedback ? (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={`mt-4 flex flex-wrap items-center gap-2 rounded border px-3.5 py-2.5 text-xs ${
            feedback.tone === 'error'
              ? 'border-vaca-red/50 bg-vaca-red/10 text-vaca-text'
              : 'border-vaca-green/40 bg-vaca-green/10 text-vaca-text'
          }`}
        >
          <span
            className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase ${
              feedback.tone === 'error'
                ? 'bg-vaca-red/20 text-vaca-red'
                : 'bg-vaca-green/20 text-vaca-green'
            }`}
          >
            {feedback.label}
          </span>
          <span className="flex-1">{feedback.message}</span>
          {feedback.code ? (
            <span className="rounded border border-vaca-border/70 bg-vaca-bg/60 px-2 py-0.5 font-mono text-[10px] text-vaca-muted">
              Ref: {feedback.code}
            </span>
          ) : null}
        </div>
      ) : null}

      {isLoading ? (
        <div
          aria-live="polite"
          aria-busy="true"
          className="mt-5 grid gap-5 rounded-md border border-vaca-elevated bg-vaca-bg/60 p-4 sm:grid-cols-[130px_1fr]"
        >
          <div className="aspect-[2/3] animate-pulse rounded-[4px] bg-vaca-elevated" />
          <div className="space-y-3 py-1">
            <div className="h-3.5 w-36 animate-pulse rounded bg-vaca-elevated" />
            <div className="h-6 w-2/3 animate-pulse rounded bg-vaca-elevated" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-vaca-elevated" />
            <div className="h-12 w-full animate-pulse rounded bg-vaca-elevated" />
            <p className="text-xs text-vaca-muted">
              Generating recommendation and verifying book details...
            </p>
          </div>
        </div>
      ) : recommendation ? (
        <div className="mt-5 rounded-md border border-vaca-border/80 bg-vaca-bg/70 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-vaca-elevated pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase ${
                  savedEntryId
                    ? 'border-vaca-green/40 bg-vaca-green/15 text-vaca-green'
                    : 'border-vaca-orange/40 bg-vaca-orange/15 text-vaca-orange'
                }`}
              >
                {savedEntryId ? 'Saved to Shelf' : 'Draft — Not Saved Yet'}
              </span>
              <span className="rounded border border-vaca-elevated bg-vaca-surface px-2 py-0.5 text-[10px] font-medium text-vaca-muted">
                Basis: {recommendation.basis === 'shelf' ? 'Your Shelf' : 'Selected Genre'}
              </span>
              <span className="rounded border border-vaca-elevated bg-vaca-surface px-2 py-0.5 text-[10px] font-medium text-vaca-muted">
                Verified in {recommendation.attempts} attempt
                {recommendation.attempts > 1 ? 's' : ''}
              </span>
              {recommendation.usedFallback ? (
                <span className="rounded border border-vaca-blue/40 bg-vaca-blue/10 px-2 py-0.5 text-[10px] font-semibold text-vaca-blue">
                  Normalized Fallback
                </span>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleDiscardDraft}
              className="cursor-pointer text-[11px] font-semibold tracking-[0.08em] text-vaca-subtle uppercase transition-colors hover:text-vaca-white"
            >
              Dismiss
            </button>
          </div>

          <div className="grid gap-5 sm:grid-cols-[140px_1fr]">
            <div className="space-y-3">
              <div className="aspect-[2/3] overflow-hidden rounded-[4px] bg-vaca-surface ring-1 ring-inset ring-white/12">
                <BookCoverVisual
                  title={recommendation.book.title}
                  authors={recommendation.book.authors}
                  publishedYear={recommendation.book.publishedYear}
                  thumbnailUrl={recommendation.book.thumbnailUrl}
                  size="detail"
                />
              </div>
            </div>

            <div className="min-w-0 space-y-3">
              <div>
                <h3 className="font-serif text-2xl leading-tight font-semibold text-vaca-white">
                  {recommendation.book.title}
                </h3>
                {recommendation.book.subtitle ? (
                  <p className="mt-0.5 font-serif text-sm italic text-vaca-muted">
                    {recommendation.book.subtitle}
                  </p>
                ) : null}
                <p className="mt-1.5 text-xs text-vaca-text">
                  <span className="text-vaca-muted">by </span>
                  <span className="font-semibold text-vaca-white">
                    {recommendation.book.authors.length > 0
                      ? recommendation.book.authors.join(', ')
                      : 'Unknown Author'}
                  </span>
                </p>
              </div>

              <dl className="flex flex-wrap gap-x-5 gap-y-1.5 border-y border-vaca-elevated py-2.5 text-xs">
                <div>
                  <dt className="inline text-[10px] font-semibold tracking-[0.08em] text-vaca-muted uppercase">
                    Published:{' '}
                  </dt>
                  <dd className="inline font-medium text-vaca-white">
                    {recommendation.book.publishedYear ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-[10px] font-semibold tracking-[0.08em] text-vaca-muted uppercase">
                    Pages:{' '}
                  </dt>
                  <dd className="inline font-medium text-vaca-white">
                    {recommendation.book.pageCount !== null
                      ? recommendation.book.pageCount
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-[10px] font-semibold tracking-[0.08em] text-vaca-muted uppercase">
                    ISBN:{' '}
                  </dt>
                  <dd className="inline font-mono text-[11px] text-vaca-text">
                    {recommendation.book.isbn ??
                      recommendation.normalizedCandidate.isbn ??
                      '—'}
                  </dd>
                </div>
              </dl>

              {recommendation.book.categories.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {recommendation.book.categories.slice(0, 4).map((category) => (
                    <span
                      key={category}
                      className="rounded border border-vaca-elevated bg-vaca-surface px-2 py-0.5 text-[11px] text-vaca-muted"
                    >
                      {category}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="space-y-1.5 text-xs leading-relaxed">
                <p className="text-vaca-text">
                  <span className="font-semibold text-vaca-green">Why this pick: </span>
                  {recommendation.reason}
                </p>
                <p className="text-vaca-muted">
                  <span className="font-semibold text-vaca-text">Quick summary: </span>
                  {summarizeSynopsis(recommendation.book.description)}
                </p>
              </div>

              <div className="border-t border-vaca-elevated pt-3.5">
                {savedEntryId ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to="/shelf"
                      className="rounded bg-vaca-green-cta px-4 py-2 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg"
                    >
                      Open My Shelf &rarr;
                    </Link>
                    <Link
                      to={`/books/${encodeURIComponent(recommendation.book.id)}`}
                      className="rounded border border-vaca-border px-3.5 py-2 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
                    >
                      View Full Book Page
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
                        Save as:
                      </span>
                      {STATUS_OPTIONS.map((option) => {
                        const isSelected = draftStatus === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setDraftStatus(option.value)}
                            aria-pressed={isSelected}
                            className={`cursor-pointer rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              isSelected
                                ? option.activeClass
                                : 'border-vaca-elevated bg-vaca-surface text-vaca-muted hover:border-vaca-border hover:text-vaca-white'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleConfirmSave()}
                        className="cursor-pointer rounded bg-vaca-green-cta px-4 py-2 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSaving ? 'Saving to Shelf...' : 'Confirm & Add to My Shelf'}
                      </button>

                      <Link
                        to={`/books/${encodeURIComponent(recommendation.book.id)}`}
                        className="rounded border border-vaca-border px-3.5 py-2 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
                      >
                        Full Details
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
