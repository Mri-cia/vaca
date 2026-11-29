import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ShelfController } from './shelf.controller';
import { ShelfService } from './shelf.service';

@Module({
  imports: [AuthModule],
  controllers: [ShelfController],
  providers: [ShelfService],
})
export class ShelfModule {}
