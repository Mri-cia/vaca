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

export interface BooksSearchResponse {
  items: BookItem[];
  startIndex: number;
  maxResults: number;
  hasMore: boolean;
  query: string;
}
