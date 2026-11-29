import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { BookEntry } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { CreateBookEntryDto } from './dto/create-book-entry.dto';
import { QueryShelfDto } from './dto/query-shelf.dto';
import { UpdateBookEntryDto } from './dto/update-book-entry.dto';
import { ShelfService } from './shelf.service';

interface AuthenticatedRequest {
  user: AuthenticatedUser;
}

@Controller('shelf')
@UseGuards(JwtAuthGuard)
export class ShelfController {
  constructor(private readonly shelfService: ShelfService) {}

  @Post()
  create(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateBookEntryDto,
  ): Promise<BookEntry> {
    return this.shelfService.create(req.user.id, dto);
  }

  @Get()
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() query: QueryShelfDto,
  ): Promise<{ items: BookEntry[] }> {
    return this.shelfService.findAll(req.user.id, query);
  }

  @Get(':id')
  findOne(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookEntry> {
    return this.shelfService.findOne(req.user.id, id);
  }

  @Patch(':id')
  update(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBookEntryDto,
  ): Promise<BookEntry> {
    return this.shelfService.update(req.user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ deleted: true; id: string }> {
    return this.shelfService.remove(req.user.id, id);
  }
}
