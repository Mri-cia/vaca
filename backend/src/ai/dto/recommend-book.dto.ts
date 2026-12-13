import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const RECOMMEND_GENRES = [
  'random',
  'fiction',
  'science',
  'history',
  'philosophy',
  'computers',
  'fantasy',
  'biography',
] as const;

export type RecommendGenre = (typeof RECOMMEND_GENRES)[number];

export class RecommendBookDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsIn(RECOMMEND_GENRES)
  genre?: RecommendGenre;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(300)
  note?: string;

  @IsOptional()
  @IsBoolean()
  excludeShelf?: boolean;
}
