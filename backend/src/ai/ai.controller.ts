import { Body, Controller, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { AiService } from './ai.service';
import { RecommendBookDto } from './dto/recommend-book.dto';
import { AiRecommendationResponse } from './interfaces/ai-recommendation.interface';

interface AuthenticatedRequest {
  user: AuthenticatedUser;
}

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('recommend')
  recommend(
    @Request() req: AuthenticatedRequest,
    @Body() dto: RecommendBookDto,
  ): Promise<AiRecommendationResponse> {
    return this.aiService.recommendBook(req.user.id, dto);
  }
}
