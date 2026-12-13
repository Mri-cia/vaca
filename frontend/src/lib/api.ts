const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

export const API_BASE_URL = (
  rawBaseUrl && rawBaseUrl.length > 0 ? rawBaseUrl : 'http://localhost:3000/api'
).replace(/\/+$/, '');

export interface AuthUser {
  id: string;
  email: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CredentialsPayload {
  email: string;
  password: string;
}

export interface RegisterResponse {
  message: string;
  user: AuthUser;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
}

export type BookOrderBy = 'relevance' | 'newest';

export interface BookItem {
  id: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  publishedYear: string | null;
  description: string | null;
  pageCount: number | null;
  categories: string[];
  thumbnailUrl: string | null;
  isbn: string | null;
}

export interface BooksSearchParams {
  q?: string;
  subject?: string;
  orderBy?: BookOrderBy;
  startIndex?: number;
  maxResults?: number;
}

export interface BooksSearchResponse {
  items: BookItem[];
  startIndex: number;
  maxResults: number;
  hasMore: boolean;
  query: string;
}

export type ReadingStatus = 'WANT_TO_READ' | 'READING' | 'FINISHED';

export interface BookEntry {
  id: string;
  userId: string;
  googleBookId: string;
  title: string;
  authors: string[];
  thumbnailUrl: string | null;
  publishedYear: string | null;
  status: ReadingStatus;
  review: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShelfListResponse {
  items: BookEntry[];
}

export interface CreateBookEntryInput {
  googleBookId: string;
  title: string;
  authors?: string[];
  thumbnailUrl?: string | null;
  publishedYear?: string | null;
  status?: ReadingStatus;
  review?: string | null;
}

export interface UpdateBookEntryInput {
  status?: ReadingStatus;
  review?: string | null;
}

export interface DeleteBookEntryResponse {
  deleted: boolean;
  id: string;
}

export type RecommendGenre =
  | 'random'
  | 'fiction'
  | 'science'
  | 'history'
  | 'philosophy'
  | 'computers'
  | 'fantasy'
  | 'biography';

export interface RecommendBookInput {
  genre?: RecommendGenre;
  note?: string;
  excludeShelf?: boolean;
}

export interface AiRecommendationResponse {
  book: BookItem;
  reason: string;
  basis: 'shelf' | 'genre';
  genre: RecommendGenre;
  attempts: number;
  usedFallback: boolean;
  normalizedCandidate: {
    title: string;
    isbn: string | null;
  };
}

export type ApiErrorSource = 'ai' | 'database' | 'backend';

export class ApiError extends Error {
  readonly status: number;
  readonly source?: ApiErrorSource;
  readonly code?: string;

  constructor(
    status: number,
    message: string,
    source?: ApiErrorSource,
    code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.source = source;
    this.code = code;
  }
}

interface ApiAuthHandlers {
  getAccessToken: () => string | null;
  onUnauthorized: () => void;
}

let authHandlers: ApiAuthHandlers = {
  getAccessToken: () => null,
  onUnauthorized: () => {},
};

export function configureApiAuth(handlers: ApiAuthHandlers): void {
  authHandlers = handlers;
}

interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  requiresAuth?: boolean;
  signal?: AbortSignal;
}

function extractErrorSource(payload: unknown): ApiErrorSource | undefined {
  if (payload && typeof payload === 'object' && 'source' in payload) {
    const source = (payload as { source?: unknown }).source;
    if (source === 'ai' || source === 'database' || source === 'backend') {
      return source;
    }
  }
  return undefined;
}

function extractErrorCode(payload: unknown): string | undefined {
  if (payload && typeof payload === 'object' && 'code' in payload) {
    const code = (payload as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim().length > 0) {
      return code.trim();
    }
  }
  return undefined;
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
    if (Array.isArray(message)) {
      const joined = message
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .join('. ');
      if (joined.length > 0) {
        return joined;
      }
    }
  }

  if (status === 401) {
    return 'Unauthorized. Please sign in again.';
  }
  if (status === 429) {
    return 'Too many requests. Please wait a moment and try again.';
  }
  return `Request failed with status ${status}.`;
}

export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, requiresAuth = true, signal } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (requiresAuth) {
    const token = authHandlers.getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError(
      0,
      'Unable to reach the Vaca service right now. Please check your connection and try again.',
      'backend',
      'API_UNREACHABLE',
    );
  }

  let parsedBody: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      parsedBody = await response.json();
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    const message = extractErrorMessage(parsedBody, response.status);
    const source = extractErrorSource(parsedBody);
    const code = extractErrorCode(parsedBody);
    if (response.status === 401 && requiresAuth) {
      authHandlers.onUnauthorized();
    }
    throw new ApiError(response.status, message, source, code);
  }

  return parsedBody as T;
}

export function registerApi(payload: CredentialsPayload): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: payload,
    requiresAuth: false,
  });
}

export function loginApi(payload: CredentialsPayload): Promise<LoginResponse> {
  return apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    requiresAuth: false,
  });
}

export function getMeApi(signal?: AbortSignal): Promise<MeResponse> {
  return apiFetch<MeResponse>('/auth/me', {
    method: 'GET',
    requiresAuth: true,
    signal,
  });
}

export function searchBooksApi(
  params: BooksSearchParams = {},
  signal?: AbortSignal,
): Promise<BooksSearchResponse> {
  const searchParams = new URLSearchParams();

  const trimmedQuery = params.q?.trim();
  if (trimmedQuery) {
    searchParams.set('q', trimmedQuery);
  }

  const trimmedSubject = params.subject?.trim();
  if (trimmedSubject) {
    searchParams.set('subject', trimmedSubject);
  }

  if (params.orderBy) {
    searchParams.set('orderBy', params.orderBy);
  }

  if (typeof params.startIndex === 'number' && params.startIndex >= 0) {
    searchParams.set('startIndex', String(params.startIndex));
  }

  if (typeof params.maxResults === 'number' && params.maxResults > 0) {
    searchParams.set('maxResults', String(params.maxResults));
  }

  const queryString = searchParams.toString();
  const path = queryString ? `/books?${queryString}` : '/books';

  return apiFetch<BooksSearchResponse>(path, {
    method: 'GET',
    requiresAuth: true,
    signal,
  });
}

export function getBookByIdApi(volumeId: string, signal?: AbortSignal): Promise<BookItem> {
  return apiFetch<BookItem>(`/books/${encodeURIComponent(volumeId)}`, {
    method: 'GET',
    requiresAuth: true,
    signal,
  });
}

export function getShelfApi(
  status?: ReadingStatus,
  signal?: AbortSignal,
): Promise<ShelfListResponse> {
  const path = status ? `/shelf?status=${encodeURIComponent(status)}` : '/shelf';
  return apiFetch<ShelfListResponse>(path, {
    method: 'GET',
    requiresAuth: true,
    signal,
  });
}

export function createShelfEntryApi(input: CreateBookEntryInput): Promise<BookEntry> {
  const payload: Record<string, unknown> = {
    googleBookId: input.googleBookId.trim(),
    title: input.title.trim().slice(0, 300),
  };

  if (Array.isArray(input.authors) && input.authors.length > 0) {
    payload.authors = input.authors
      .map((author) => author.trim().slice(0, 150))
      .filter((author) => author.length > 0)
      .slice(0, 20);
  }

  const trimmedThumb = input.thumbnailUrl?.trim();
  if (trimmedThumb && /^https:\/\//i.test(trimmedThumb) && trimmedThumb.length <= 1000) {
    payload.thumbnailUrl = trimmedThumb;
  }

  const trimmedYear = input.publishedYear?.trim();
  if (trimmedYear && /^\d{4}$/.test(trimmedYear)) {
    payload.publishedYear = trimmedYear;
  }

  if (input.status) {
    payload.status = input.status;
  }

  const trimmedReview = input.review?.trim();
  if (trimmedReview && trimmedReview.length > 0) {
    payload.review = trimmedReview.slice(0, 2000);
  }

  return apiFetch<BookEntry>('/shelf', {
    method: 'POST',
    body: payload,
    requiresAuth: true,
  });
}

export function updateShelfEntryApi(
  id: string,
  input: UpdateBookEntryInput,
): Promise<BookEntry> {
  const payload: Record<string, unknown> = {};

  if (input.status !== undefined) {
    payload.status = input.status;
  }

  if (input.review !== undefined) {
    if (input.review === null) {
      payload.review = null;
    } else {
      const trimmed = input.review.trim();
      payload.review = trimmed.length > 0 ? trimmed.slice(0, 2000) : null;
    }
  }

  return apiFetch<BookEntry>(`/shelf/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
    requiresAuth: true,
  });
}

export function deleteShelfEntryApi(id: string): Promise<DeleteBookEntryResponse> {
  return apiFetch<DeleteBookEntryResponse>(`/shelf/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requiresAuth: true,
  });
}

export function recommendBookApi(
  input: RecommendBookInput = {},
  signal?: AbortSignal,
): Promise<AiRecommendationResponse> {
  const payload: Record<string, unknown> = {};

  if (input.genre) {
    payload.genre = input.genre;
  }

  const trimmedNote = input.note?.trim();
  if (trimmedNote && trimmedNote.length > 0) {
    payload.note = trimmedNote.slice(0, 300);
  }

  if (typeof input.excludeShelf === 'boolean') {
    payload.excludeShelf = input.excludeShelf;
  }

  return apiFetch<AiRecommendationResponse>('/ai/recommend', {
    method: 'POST',
    body: payload,
    requiresAuth: true,
    signal,
  });
}
