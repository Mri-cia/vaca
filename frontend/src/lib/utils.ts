import type { BookEntry, ReadingStatus } from './api';

export type ShelfFilter = 'ALL' | ReadingStatus;

export interface RegisterValidationResult {
  valid: boolean;
  email: string;
  error: string | null;
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function filterShelfEntries(
  entries: ReadonlyArray<BookEntry>,
  activeFilter: ShelfFilter,
): BookEntry[] {
  if (activeFilter === 'ALL') {
    return [...entries];
  }
  return entries.filter((entry) => entry.status === activeFilter);
}

export function validateRegisterInput(
  email: string,
  password: string,
): RegisterValidationResult {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !BASIC_EMAIL_REGEX.test(trimmedEmail)) {
    return {
      valid: false,
      email: trimmedEmail,
      error: 'Please enter a valid email address.',
    };
  }

  if (password.length < 8) {
    return {
      valid: false,
      email: trimmedEmail,
      error: 'Password must be at least 8 characters long.',
    };
  }

  if (password.length > 72) {
    return {
      valid: false,
      email: trimmedEmail,
      error: 'Password must be at most 72 characters long.',
    };
  }

  return {
    valid: true,
    email: trimmedEmail,
    error: null,
  };
}

export function splitDescriptionParagraphs(
  description: string | null | undefined,
): string[] {
  if (!description) {
    return [];
  }
  return description
    .split(/\r?\n(?:[ \t]*\r?\n)+/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}
