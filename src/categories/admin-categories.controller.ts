import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, DeleteCategoryQueryDto, UpdateCategoryDto } from './dto/category.dto';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin Categories')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('categories')
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  async list() {
    return { items: await this.service.listItems() };
  }

  @Post()
  create(@Body() dto: CreateCategoryDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '409 if products exist, unless ?reassignTo=<categoryId>' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Query() q: DeleteCategoryQueryDto) {
    return this.service.remove(id, q.reassignTo);
  }
}
