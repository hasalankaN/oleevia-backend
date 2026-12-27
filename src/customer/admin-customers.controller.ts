import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CustomerService } from './customer.service';
import { AdminCustomersQueryDto } from './dto/customer.dto';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin Customers')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('customers')
@Controller('admin/customers')
export class AdminCustomersController {
  constructor(private readonly service: CustomerService) {}

  @Get()
  list(@Query() q: AdminCustomersQueryDto) {
    return this.service.listAdmin(q);
  }
}
