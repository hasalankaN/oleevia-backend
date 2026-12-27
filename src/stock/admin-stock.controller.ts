import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StockService } from './stock.service';
import { AdminStockQueryDto, UpdateStockDto } from './dto/stock.dto';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin Stock')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('stock')
@Controller('admin/stock')
export class AdminStockController {
  constructor(private readonly service: StockService) {}

  @Get()
  list(@Query() q: AdminStockQueryDto) {
    return this.service.list(q);
  }

  @Patch(':productId')
  update(@Param('productId', ParseIntPipe) productId: number, @Body() dto: UpdateStockDto) {
    return this.service.update(productId, dto);
  }
}
