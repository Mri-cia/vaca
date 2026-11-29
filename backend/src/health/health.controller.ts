import { Controller, Get } from '@nestjs/common';
import { DatabaseStatus, PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHealth(): Promise<{
    status: 'ok';
    database: DatabaseStatus;
    timestamp: string;
  }> {
    const database = await this.prisma.ping();
    return {
      status: 'ok',
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
