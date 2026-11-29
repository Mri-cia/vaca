import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BooksService } from './books.service';
import { QueryBooksDto } from './dto/query-books.dto';
import { BookItem, BooksSearchResponse } from './interfaces/book-item.interface';

@Controller('books')
@UseGuards(JwtAuthGuard)
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Get()
  searchBooks(@Query() query: QueryBooksDto): Promise<BooksSearchResponse> {
    return this.booksService.searchBooks(query);
  }

  @Get(':volumeId')
  getBookById(@Param('volumeId') volumeId: string): Promise<BookItem> {
    return this.booksService.getBookById(volumeId);
  }
}
