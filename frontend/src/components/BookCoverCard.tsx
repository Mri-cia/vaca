import { memo, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { BookItem } from '../lib/api';

export function isSafeHttpsUrl(url: string | null | undefined): url is string {
  return typeof url === 'string' && /^https:\/\//i.test(url.trim());
}

function getOptimizedCoverUrl(url: string, size: 'grid' | 'detail'): string {
  const trimmed = url.trim();
  if (size !== 'grid') {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname === 'books.google.com' &&
      parsed.pathname === '/books/content' &&
      parsed.searchParams.has('edge')
    ) {
      parsed.searchParams.delete('edge');
      return parsed.toString();
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}

interface BookCoverVisualProps {
  title: string;
  authors: string[];
  publishedYear: string | null;
  thumbnailUrl: string | null;
  size?: 'grid' | 'detail';
  priority?: boolean;
}

export const BookCoverVisual = memo(function BookCoverVisual({
  title,
  authors,
  publishedYear,
  thumbnailUrl,
  size = 'grid',
  priority,
}: BookCoverVisualProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const resolvedSrc = isSafeHttpsUrl(thumbnailUrl)
    ? getOptimizedCoverUrl(thumbnailUrl, size)
    : null;

  useEffect(() => {
    setImageFailed(false);
  }, [resolvedSrc]);

  const hasValidCover = resolvedSrc !== null && !imageFailed;
  const primaryAuthor = authors.length > 0 ? authors[0] : 'Unknown Author';
  const isPriority = priority ?? size === 'detail';
  const dimensions =
    size === 'detail' ? { width: 260, height: 390 } : { width: 180, height: 270 };

  if (hasValidCover) {
    return (
      <img
        src={resolvedSrc}
        alt={`Cover of ${title}`}
        width={dimensions.width}
        height={dimensions.height}
        loading={isPriority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={isPriority ? 'high' : 'low'}
        onError={() => setImageFailed(true)}
        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
      />
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-vaca-surface p-3.5 text-left">
      <div className="absolute inset-y-0 left-0 flex w-1.5 flex-col" aria-hidden="true">
        <span className="flex-1 bg-vaca-orange" />
        <span className="flex-1 bg-vaca-green" />
        <span className="flex-1 bg-vaca-blue" />
      </div>

      <div className="pl-2">
        <p className="text-[9px] font-semibold tracking-[0.14em] text-vaca-subtle uppercase">
          Vaca Edition
        </p>
        <h3
          className={`mt-2 font-serif leading-snug font-semibold text-vaca-white ${
            size === 'detail' ? 'text-xl line-clamp-6' : 'text-sm line-clamp-4'
          }`}
        >
          {title}
        </h3>
      </div>

      <div className="border-t border-vaca-elevated pt-2 pl-2">
        <p className="truncate text-[11px] font-medium text-vaca-muted">{primaryAuthor}</p>
        {publishedYear ? (
          <p className="mt-0.5 text-[10px] tracking-[0.08em] text-vaca-subtle">{publishedYear}</p>
        ) : null}
      </div>
    </div>
  );
});

interface BookCoverCardProps {
  book: BookItem;
  priority?: boolean;
}

export const BookCoverCard = memo(function BookCoverCard({
  book,
  priority = false,
}: BookCoverCardProps) {
  const authorSummary = book.authors.length > 0 ? book.authors[0] : 'Unknown Author';

  return (
    <Link
      to={`/books/${encodeURIComponent(book.id)}`}
      aria-label={`${book.title}${book.publishedYear ? ` (${book.publishedYear})` : ''}`}
      className="group relative block aspect-[2/3] overflow-hidden rounded-[4px] bg-vaca-surface ring-1 ring-inset ring-white/12 transition-all duration-150 hover:shadow-[0_0_0_2px_#00E054,0_12px_24px_rgba(0,0,0,0.45)] focus:outline-none focus-visible:shadow-[0_0_0_2px_#00E054]"
    >
      <BookCoverVisual
        title={book.title}
        authors={book.authors}
        publishedYear={book.publishedYear}
        thumbnailUrl={book.thumbnailUrl}
        size="grid"
        priority={priority}
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#14181C]/95 via-[#14181C]/80 to-transparent px-2.5 pt-8 pb-2.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
        <p className="line-clamp-2 text-xs leading-tight font-semibold text-vaca-white">
          {book.title}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-vaca-muted">
          <span className="truncate">{authorSummary}</span>
          {book.publishedYear ? (
            <span className="shrink-0 font-medium text-vaca-green">{book.publishedYear}</span>
          ) : null}
        </div>
      </div>
    </Link>
  );
});
