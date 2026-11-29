import { ReadingStatus } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateBookEntryDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,64}$/)
  googleBookId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(150, { each: true })
  authors?: string[];

  @IsOptional()
  @IsUrl({
    protocols: ['https'],
    require_protocol: true,
    require_tld: true,
  })
  @MaxLength(1000)
  thumbnailUrl?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}$/)
  publishedYear?: string | null;

  @IsOptional()
  @IsEnum(ReadingStatus)
  status?: ReadingStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  review?: string | null;
}
