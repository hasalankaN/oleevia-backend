import { Body, Controller, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { NewsletterService } from './newsletter.service';
import { SubscribeDto } from './dto/subscribe.dto';

@ApiTags('Newsletter')
@Controller('newsletter')
export class NewsletterController {
  constructor(private readonly service: NewsletterService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Join the Inner Circle (201 new, 200 if already subscribed)' })
  async subscribe(@Body() dto: SubscribeDto, @Res({ passthrough: true }) res: Response) {
    const { created, ...body } = await this.service.subscribe(dto.email);
    res.status(created ? 201 : 200);
    return body;
  }
}
