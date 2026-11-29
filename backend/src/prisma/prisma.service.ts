import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

export type DatabaseStatus = 'connected' | 'unconfigured' | 'disconnected';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  async ping(): Promise<DatabaseStatus> {
    if (!process.env.DATABASE_URL) {
      return 'unconfigured';
    }

    try {
      await this.$queryRaw`SELECT 1`;
      return 'connected';
    } catch {
      return 'disconnected';
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (process.env.DATABASE_URL) {
      await this.$disconnect().catch(() => undefined);
    }
  }
}
