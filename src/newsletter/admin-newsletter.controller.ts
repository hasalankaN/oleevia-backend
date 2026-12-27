import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { NewsletterService } from './newsletter.service';
import { NewsletterExportQueryDto } from './dto/subscribe.dto';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin Newsletter')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('newsletter')
@Controller('admin/newsletter')
export class AdminNewsletterController {
  constructor(private readonly service: NewsletterService) {}

  @Get()
  async list(@Query() q: NewsletterExportQueryDto, @Res({ passthrough: true }) res: Response) {
    const data = await this.service.list();
    if (q.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="newsletter-subscribers.csv"');
      return ['email,subscribedAt', ...data.items.map((s) => `${s.email},${s.createdAt.toISOString()}`)].join('\n');
    }
    return data;
  }
}
