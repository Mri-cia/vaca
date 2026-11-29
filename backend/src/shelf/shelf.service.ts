import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookEntry, Prisma, ReadingStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookEntryDto } from './dto/create-book-entry.dto';
import { QueryShelfDto } from './dto/query-shelf.dto';
import { UpdateBookEntryDto } from './dto/update-book-entry.dto';

@Injectable()
export class ShelfService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateBookEntryDto): Promise<BookEntry> {
    const authors = (dto.authors ?? [])
      .map((author) => author.trim())
      .filter((author) => author.length > 0);
    const review = dto.review?.trim() || null;

    try {
      return await this.prisma.bookEntry.create({
        data: {
          userId,
          googleBookId: dto.googleBookId,
          title: dto.title.trim(),
          authors,
          thumbnailUrl: dto.thumbnailUrl?.trim() || null,
          publishedYear: dto.publishedYear?.trim() || null,
          status: dto.status ?? ReadingStatus.WANT_TO_READ,
          review,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('This book is already in your shelf');
      }
      throw error;
    }
  }

  async findAll(
    userId: string,
    query: QueryShelfDto,
  ): Promise<{ items: BookEntry[] }> {
    const items = await this.prisma.bookEntry.findMany({
      where: {
        userId,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });

    return { items };
  }

  async findOne(userId: string, id: string): Promise<BookEntry> {
    const entry = await this.prisma.bookEntry.findFirst({
      where: { id, userId },
    });

    if (!entry) {
      throw new NotFoundException('Bookshelf entry not found');
    }

    return entry;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateBookEntryDto,
  ): Promise<BookEntry> {
    const existing = await this.prisma.bookEntry.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Bookshelf entry not found');
    }

    const data: Prisma.BookEntryUpdateInput = {};
    if (dto.status !== undefined) {
      data.status = dto.status;
    }
    if (dto.review !== undefined) {
      data.review = dto.review === null ? null : dto.review.trim() || null;
    }

    return this.prisma.bookEntry.update({
      where: { id: existing.id },
      data,
    });
  }

  async remove(
    userId: string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    const result = await this.prisma.bookEntry.deleteMany({
      where: { id, userId },
    });

    if (result.count === 0) {
      throw new NotFoundException('Bookshelf entry not found');
    }

    return { deleted: true, id };
  }
}
