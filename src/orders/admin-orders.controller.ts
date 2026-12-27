import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { AdminOrdersQueryDto, ReviewOrderDto, UpdateOrderStatusDto } from './dto/order.dto';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin Orders')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('orders')
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly service: OrdersService) {}

  @Get()
  list(@Query() q: AdminOrdersQueryDto) {
    return this.service.listAdmin(q);
  }

  @Patch(':id/review')
  review(@Param('id') id: string, @Body() dto: ReviewOrderDto) {
    return this.service.review(id.trim().toUpperCase(), dto);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto) {
    return this.service.updateStatus(id.trim().toUpperCase(), dto);
  }
}
