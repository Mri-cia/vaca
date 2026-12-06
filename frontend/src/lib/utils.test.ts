import { describe, expect, it } from 'vitest';
import type { BookEntry } from './api';
import {
  filterShelfEntries,
  splitDescriptionParagraphs,
  validateRegisterInput,
} from './utils';

function makeEntry(overrides: Partial<BookEntry> = {}): BookEntry {
  return {
    id: 'entry-1',
    userId: 'user-1',
    googleBookId: 'book-1',
    title: 'Dune',
    authors: ['Frank Herbert'],
    thumbnailUrl: 'https://example.com/dune.jpg',
    publishedYear: '1965',
    status: 'WANT_TO_READ',
    review: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('filterShelfEntries', () => {
  it('returns only entries matching the selected reading status (happy path)', () => {
    // Arrange
    const entries: BookEntry[] = [
      makeEntry({ id: '1', status: 'WANT_TO_READ' }),
      makeEntry({ id: '2', status: 'READING' }),
      makeEntry({ id: '3', status: 'FINISHED' }),
      makeEntry({ id: '4', status: 'READING' }),
    ];

    // Act
    const result = filterShelfEntries(entries, 'READING');

    // Assert
    expect(result).toHaveLength(2);
    expect(result.map((entry) => entry.id)).toEqual(['2', '4']);
  });

  it('returns a shallow copy of all entries when filter is ALL without mutating input (happy path)', () => {
    // Arrange
    const entries: BookEntry[] = [
      makeEntry({ id: '1', status: 'WANT_TO_READ' }),
      makeEntry({ id: '2', status: 'FINISHED' }),
    ];

    // Act
    const result = filterShelfEntries(entries, 'ALL');

    // Assert
    expect(result).toEqual(entries);
    expect(result).not.toBe(entries);
  });

  it('returns an empty array when no entries match the selected status (edge case)', () => {
    // Arrange
    const entries: BookEntry[] = [
      makeEntry({ id: '1', status: 'WANT_TO_READ' }),
      makeEntry({ id: '2', status: 'READING' }),
    ];

    // Act
    const result = filterShelfEntries(entries, 'FINISHED');

    // Assert
    expect(result).toEqual([]);
  });

  it('returns an empty array when entries list is empty (edge case)', () => {
    // Arrange
    const entries: BookEntry[] = [];

    // Act
    const result = filterShelfEntries(entries, 'ALL');

    // Assert
    expect(result).toEqual([]);
  });
});

describe('validateRegisterInput', () => {
  it('trims valid email and accepts a password within 8-72 characters (happy path)', () => {
    // Arrange
    const email = '  reader@example.com  ';
    const password = 'strongPassword123';

    // Act
    const result = validateRegisterInput(email, password);

    // Assert
    expect(result).toEqual({
      valid: true,
      email: 'reader@example.com',
      error: null,
    });
  });

  it('rejects blank or malformed email addresses (invalid input)', () => {
    // Arrange
    const blankEmail = '   ';
    const malformedEmail = 'not-an-email';
    const password = 'validPassword123';

    // Act
    const blankResult = validateRegisterInput(blankEmail, password);
    const malformedResult = validateRegisterInput(malformedEmail, password);

    // Assert
    expect(blankResult).toEqual({
      valid: false,
      email: '',
      error: 'Please enter a valid email address.',
    });
    expect(malformedResult).toEqual({
      valid: false,
      email: 'not-an-email',
      error: 'Please enter a valid email address.',
    });
  });

  it('rejects a password shorter than 8 characters (edge/invalid input)', () => {
    // Arrange
    const email = 'reader@example.com';
    const shortPassword = '1234567';

    // Act
    const result = validateRegisterInput(email, shortPassword);

    // Assert
    expect(result).toEqual({
      valid: false,
      email: 'reader@example.com',
      error: 'Password must be at least 8 characters long.',
    });
  });

  it('rejects a password longer than 72 characters (edge/invalid input)', () => {
    // Arrange
    const email = 'reader@example.com';
    const longPassword = 'a'.repeat(73);

    // Act
    const result = validateRegisterInput(email, longPassword);

    // Assert
    expect(result).toEqual({
      valid: false,
      email: 'reader@example.com',
      error: 'Password must be at most 72 characters long.',
    });
  });
});

describe('splitDescriptionParagraphs', () => {
  it('splits multi-paragraph text on LF and CRLF blank lines and trims each paragraph (happy path)', () => {
    // Arrange
    const description = '  First paragraph.  \n\nSecond paragraph.\r\n\r\nThird paragraph. ';

    // Act
    const result = splitDescriptionParagraphs(description);

    // Assert
    expect(result).toEqual([
      'First paragraph.',
      'Second paragraph.',
      'Third paragraph.',
    ]);
  });

  it('preserves single newline line breaks within the same paragraph (edge case)', () => {
    // Arrange
    const description = 'Line one of synopsis\nLine two of same paragraph.';

    // Act
    const result = splitDescriptionParagraphs(description);

    // Assert
    expect(result).toEqual(['Line one of synopsis\nLine two of same paragraph.']);
  });

  it('ignores extra blank lines and whitespace-only separator lines (edge case)', () => {
    // Arrange
    const description = '\n\n  Intro paragraph.\n   \n\t\nClosing paragraph.\n\n';

    // Act
    const result = splitDescriptionParagraphs(description);

    // Assert
    expect(result).toEqual(['Intro paragraph.', 'Closing paragraph.']);
  });

  it('returns an empty array for null, undefined, empty, or whitespace-only input (invalid/edge input)', () => {
    // Arrange
    const inputs: Array<string | null | undefined> = [null, undefined, '', '   \n\n\t  '];

    // Act
    const results = inputs.map((input) => splitDescriptionParagraphs(input));

    // Assert
    expect(results).toEqual([[], [], [], []]);
  });
});
