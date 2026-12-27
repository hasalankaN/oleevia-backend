import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { AdminListProductsQueryDto, CreateProductDto, UpdateProductDto } from './dto/product.dto';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin Products')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('products')
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly service: ProductsService) {}

  @Get()
  list(@Query() q: AdminListProductsQueryDto) {
    return this.service.listAdmin(q);
  }

  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
