import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin Dashboard')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('dashboard')
@Controller('admin/dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get()
  get() {
    return this.service.getDashboard();
  }
}
