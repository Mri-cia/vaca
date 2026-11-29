import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QueryBooksDto } from './dto/query-books.dto';
import { BookItem, BooksSearchResponse } from './interfaces/book-item.interface';

interface GoogleBooksIndustryIdentifier {
  type?: string;
  identifier?: string;
}

interface GoogleBooksVolumeInfo {
  title?: string;
  subtitle?: string;
  authors?: unknown;
  publishedDate?: string;
  description?: string;
  pageCount?: unknown;
  categories?: unknown;
  imageLinks?: {
    thumbnail?: string;
    smallThumbnail?: string;
  };
  industryIdentifiers?: GoogleBooksIndustryIdentifier[];
}

interface GoogleBooksVolume {
  id?: string;
  volumeInfo?: GoogleBooksVolumeInfo;
}

interface GoogleBooksSearchApiResponse {
  items?: GoogleBooksVolume[];
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const GOOGLE_BOOKS_BASE_URL = 'https://www.googleapis.com/books/v1/volumes';
const VOLUME_ID_REGEX = /^[A-Za-z0-9_-]{1,64}$/;
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 100;
const REQUEST_TIMEOUT_MS = 10_000;

@Injectable()
export class BooksService {
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(private readonly configService: ConfigService) {}

  async searchBooks(dto: QueryBooksDto): Promise<BooksSearchResponse> {
    const query = this.buildQuery(dto.q, dto.subject);
    const orderBy = dto.orderBy ?? 'relevance';
    const startIndex = dto.startIndex ?? 0;
    const maxResults = dto.maxResults ?? 24;

    const cacheKey = `search:${query}|${orderBy}|${startIndex}|${maxResults}`;
    const cached = this.getCached<BooksSearchResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const url = new URL(GOOGLE_BOOKS_BASE_URL);
    url.searchParams.set('q', query);
    url.searchParams.set('printType', 'books');
    url.searchParams.set('orderBy', orderBy);
    url.searchParams.set('startIndex', String(startIndex));
    url.searchParams.set('maxResults', String(maxResults));
    this.appendApiKey(url);

    const data = await this.fetchJson<GoogleBooksSearchApiResponse>(url);
    const rawItems = Array.isArray(data.items) ? data.items : [];
    const items = rawItems
      .filter((volume): volume is GoogleBooksVolume & { id: string } =>
        Boolean(volume?.id),
      )
      .map((volume) => this.normalizeVolume(volume));

    const result: BooksSearchResponse = {
      items,
      startIndex,
      maxResults,
      hasMore: items.length === maxResults,
      query,
    };

    this.setCached(cacheKey, result);
    return result;
  }

  async getBookById(volumeId: string): Promise<BookItem> {
    if (!VOLUME_ID_REGEX.test(volumeId)) {
      throw new BadRequestException('Invalid book volume ID');
    }

    const cacheKey = `volume:${volumeId}`;
    const cached = this.getCached<BookItem>(cacheKey);
    if (cached) {
      return cached;
    }

    const url = new URL(
      `${GOOGLE_BOOKS_BASE_URL}/${encodeURIComponent(volumeId)}`,
    );
    this.appendApiKey(url);

    const data = await this.fetchJson<GoogleBooksVolume>(url, {
      treat404AsNotFound: true,
    });

    if (!data?.id) {
      throw new NotFoundException('Book not found');
    }

    const book = this.normalizeVolume(data);
    this.setCached(cacheKey, book);
    return book;
  }

  private buildQuery(rawQuery?: string, rawSubject?: string): string {
    const q = rawQuery?.trim() ?? '';
    const sanitizedSubject = rawSubject
      ? rawSubject
          .replace(/[^A-Za-z0-9 -]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
      : '';

    const subjectPart = sanitizedSubject
      ? sanitizedSubject.includes(' ')
        ? `subject:"${sanitizedSubject}"`
        : `subject:${sanitizedSubject}`
      : '';

    if (q && subjectPart) {
      return `${q} ${subjectPart}`;
    }
    if (q) {
      return q;
    }
    if (subjectPart) {
      return `${sanitizedSubject} ${subjectPart}`;
    }
    return 'fiction subject:fiction';
  }

  private appendApiKey(url: URL): void {
    const apiKey = this.configService.get<string>('GOOGLE_BOOKS_API_KEY')?.trim();
    if (apiKey && apiKey !== 'your-google-books-api-key') {
      url.searchParams.set('key', apiKey);
    }
  }

  private async fetchJson<T>(
    url: URL,
    options?: { treat404AsNotFound?: boolean },
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new BadGatewayException(
        'Unable to reach Google Books API. Please try again.',
      );
    }

    if (!response.ok) {
      if (options?.treat404AsNotFound && response.status === 404) {
        throw new NotFoundException('Book not found');
      }
      if (response.status === 429) {
        throw new ServiceUnavailableException(
          'Google Books API rate limit reached. Please try again shortly.',
        );
      }
      if (response.status >= 500) {
        throw new BadGatewayException(
          'Google Books API is temporarily unavailable.',
        );
      }
      throw new BadGatewayException('Failed to fetch data from Google Books API.');
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new BadGatewayException('Invalid response from Google Books API.');
    }
  }

  private normalizeVolume(volume: GoogleBooksVolume): BookItem {
    const info = volume.volumeInfo ?? {};

    return {
      id: volume.id ?? '',
      title: info.title?.trim() || 'Untitled',
      subtitle: info.subtitle?.trim() || null,
      authors: this.normalizeStringArray(info.authors),
      publishedYear: this.extractPublishedYear(info.publishedDate),
      description: this.sanitizeDescription(info.description),
      pageCount:
        typeof info.pageCount === 'number' && Number.isFinite(info.pageCount)
          ? info.pageCount
          : null,
      categories: this.normalizeStringArray(info.categories),
      thumbnailUrl: this.normalizeThumbnailUrl(
        info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail,
      ),
      isbn: this.extractIsbn(info.industryIdentifiers),
    };
  }

  private normalizeStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }

  private extractPublishedYear(publishedDate?: string): string | null {
    if (!publishedDate) {
      return null;
    }
    const match = /\b(\d{4})\b/.exec(publishedDate);
    return match ? match[1] : null;
  }

  private normalizeThumbnailUrl(rawUrl?: string): string | null {
    if (!rawUrl) {
      return null;
    }
    const httpsUrl = rawUrl.trim().replace(/^http:\/\//i, 'https://');
    return httpsUrl.startsWith('https://') ? httpsUrl : null;
  }

  private sanitizeDescription(rawDescription?: string): string | null {
    if (!rawDescription) {
      return null;
    }

    const plainText = rawDescription
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return plainText.length > 0 ? plainText : null;
  }

  private extractIsbn(
    identifiers?: GoogleBooksIndustryIdentifier[],
  ): string | null {
    if (!Array.isArray(identifiers)) {
      return null;
    }

    const isbn13 = identifiers.find(
      (entry) => entry?.type === 'ISBN_13' && entry.identifier,
    );
    if (isbn13?.identifier) {
      return isbn13.identifier;
    }

    const isbn10 = identifiers.find(
      (entry) => entry?.type === 'ISBN_10' && entry.identifier,
    );
    return isbn10?.identifier ?? null;
  }

  private getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value as T;
  }

  private setCached<T>(key: string, value: T): void {
    const now = Date.now();
    for (const [existingKey, existingEntry] of this.cache.entries()) {
      if (now > existingEntry.expiresAt) {
        this.cache.delete(existingKey);
      }
    }

    if (this.cache.size >= CACHE_MAX_ENTRIES && !this.cache.has(key)) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, {
      value,
      expiresAt: now + CACHE_TTL_MS,
    });
  }
}
