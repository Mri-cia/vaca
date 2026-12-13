import { BookItem } from '../../books/interfaces/book-item.interface';
import { RecommendGenre } from '../dto/recommend-book.dto';

export interface NormalizedAiCandidate {
  title: string;
  isbn: string | null;
  reason: string;
  usedFallback: boolean;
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
