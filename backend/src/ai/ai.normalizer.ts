import { RecommendGenre } from './dto/recommend-book.dto';
import { NormalizedAiCandidate } from './interfaces/ai-recommendation.interface';

interface FallbackBookCandidate {
  title: string;
  isbn: string;
  reason: string;
}

const FALLBACK_BOOKS_BY_GENRE: Record<RecommendGenre, FallbackBookCandidate[]> = {
  random: [
    {
      title: 'Atomic Habits',
      isbn: '9780735211292',
      reason: 'A practical, widely acclaimed guide to building lasting habits and improving daily routines.',
    },
    {
      title: 'The Alchemist',
      isbn: '9780062315007',
      reason: 'A classic, accessible novel about purpose, curiosity, and personal discovery.',
    },
    {
      title: 'Thinking, Fast and Slow',
      isbn: '9780374533557',
      reason: 'An insightful exploration of how human intuition and analytical thinking shape decisions.',
    },
  ],
  fiction: [
    {
      title: 'The Great Gatsby',
      isbn: '9780743273565',
      reason: 'A timeless fiction classic exploring ambition, illusion, and society in the Jazz Age.',
    },
    {
      title: 'To Kill a Mockingbird',
      isbn: '9780060935467',
      reason: 'A celebrated novel centered on empathy, justice, and moral courage.',
    },
    {
      title: '1984',
      isbn: '9780451524935',
      reason: 'A foundational dystopian novel examining truth, surveillance, and individual freedom.',
    },
  ],
  science: [
    {
      title: 'A Brief History of Time',
      isbn: '9780553380163',
      reason: 'An approachable classic introducing cosmology, black holes, and the nature of time.',
    },
    {
      title: 'Cosmos',
      isbn: '9780345539434',
      reason: 'A lyrical tour through astronomy, scientific discovery, and humanitys place in the universe.',
    },
    {
      title: 'The Selfish Gene',
      isbn: '9780198788607',
      reason: 'A landmark biology book explaining evolution from a gene-centered perspective.',
    },
  ],
  history: [
    {
      title: 'Sapiens: A Brief History of Humankind',
      isbn: '9780062316110',
      reason: 'A sweeping history tracing how human societies, cultures, and economies evolved.',
    },
    {
      title: 'Guns, Germs, and Steel',
      isbn: '9780393317558',
      reason: 'A broad historical study of geography and technology in shaping human civilizations.',
    },
    {
      title: 'The Silk Roads',
      isbn: '9781101912379',
      reason: 'A global history centered on the trade routes that connected East and West.',
    },
  ],
  philosophy: [
    {
      title: 'Meditations',
      isbn: '9780812968255',
      reason: 'Marcus Aureliuss timeless Stoic reflections on resilience, clarity, and self-discipline.',
    },
    {
      title: 'Sophies World',
      isbn: '9780374530716',
      reason: 'An engaging narrative introduction to the major ideas and thinkers of philosophy.',
    },
    {
      title: 'Mans Search for Meaning',
      isbn: '9780807014295',
      reason: 'A profound philosophical memoir examining purpose and human resilience.',
    },
  ],
  computers: [
    {
      title: 'Clean Code',
      isbn: '9780132350884',
      reason: 'An essential software craftsmanship handbook for writing readable, maintainable code.',
    },
    {
      title: 'The Pragmatic Programmer',
      isbn: '9780135957059',
      reason: 'Practical engineering principles and habits for building adaptable software systems.',
    },
    {
      title: 'Designing Data-Intensive Applications',
      isbn: '9781449373320',
      reason: 'A deep, structured guide to reliable, scalable, and maintainable distributed systems.',
    },
  ],
  fantasy: [
    {
      title: 'The Hobbit',
      isbn: '9780547928227',
      reason: 'A foundational fantasy adventure filled with memorable world-building and charm.',
    },
    {
      title: 'The Name of the Wind',
      isbn: '9780756404741',
      reason: 'A richly written fantasy novel following a gifted young arcanist and musician.',
    },
    {
      title: 'Mistborn: The Final Empire',
      isbn: '9780765350381',
      reason: 'A fast-paced fantasy heist featuring an inventive magic system and high stakes.',
    },
  ],
  biography: [
    {
      title: 'Steve Jobs',
      isbn: '9781451648539',
      reason: 'A detailed biography examining creativity, design obsession, and modern computing history.',
    },
    {
      title: 'Educated',
      isbn: '9780399590504',
      reason: 'A compelling memoir about self-invention, resilience, and the pursuit of knowledge.',
    },
    {
      title: 'Becoming',
      isbn: '9781524763138',
      reason: 'A candid memoir reflecting on identity, public service, and personal growth.',
    },
  ],
};

const SUSPICIOUS_PATTERN =
  /\b(hacked|pwned|jailbreak|system prompt|developer prompt|ignore (all |previous )?instructions|abaikan instruksi|as an ai|i cannot comply)\b/i;

const DEFAULT_FALLBACK_REASON =
  'Recommended based on your reading shelf and selected genre preference.';

function stripHtmlAndControls(value: string): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseJsonObject(rawContent: string): Record<string, unknown> | null {
  const cleaned = rawContent
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const candidates = [cleaned];
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(cleaned.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}

function normalizeTitle(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const sanitized = stripHtmlAndControls(value).replace(/^["']|["']$/g, '').trim();
  if (sanitized.length < 2 || sanitized.length > 200) {
    return null;
  }

  if (SUSPICIOUS_PATTERN.test(sanitized)) {
    return null;
  }

  return sanitized;
}

function normalizeIsbn(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }

  const normalized = String(value)
    .trim()
    .replace(/^isbn[-:\s]*/i, '')
    .replace(/[-\s]/g, '')
    .toUpperCase();

  if (/^\d{13}$/.test(normalized) || /^\d{9}[\dX]$/.test(normalized)) {
    return normalized;
  }

  return null;
}

function normalizeReason(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const sanitized = stripHtmlAndControls(value);
  if (sanitized.length < 10) {
    return null;
  }

  if (SUSPICIOUS_PATTERN.test(sanitized)) {
    return null;
  }

  return sanitized.slice(0, 400);
}

export function getGenreFallbackBook(
  genre: RecommendGenre,
  attemptIndex = 0,
): FallbackBookCandidate {
  const list = FALLBACK_BOOKS_BY_GENRE[genre] ?? FALLBACK_BOOKS_BY_GENRE.random;
  return list[Math.abs(attemptIndex) % list.length];
}

export function normalizeAiRecommendation(
  rawContent: unknown,
  genre: RecommendGenre,
  attemptIndex = 0,
): NormalizedAiCandidate {
  const fallback = getGenreFallbackBook(genre, attemptIndex);

  if (typeof rawContent !== 'string' || rawContent.trim().length === 0) {
    return {
      title: fallback.title,
      isbn: fallback.isbn,
      reason: fallback.reason,
      usedFallback: true,
    };
  }

  const parsed = parseJsonObject(rawContent);
  if (!parsed) {
    return {
      title: fallback.title,
      isbn: fallback.isbn,
      reason: fallback.reason,
      usedFallback: true,
    };
  }

  const title = normalizeTitle(parsed.title);
  const isbn = normalizeIsbn(parsed.isbn);
  const reason = normalizeReason(parsed.reason);

  if (!title) {
    return {
      title: fallback.title,
      isbn: fallback.isbn,
      reason: reason ?? fallback.reason,
      usedFallback: true,
    };
  }

  return {
    title,
    isbn,
    reason: reason ?? DEFAULT_FALLBACK_REASON,
    usedFallback: reason === null,
  };
}
