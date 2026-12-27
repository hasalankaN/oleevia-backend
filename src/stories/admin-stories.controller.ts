import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StoriesService } from './stories.service';
import { CreateStoryDto, UpdateStoryDto } from './dto/story.dto';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin Stories')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('stories')
@Controller('admin/stories')
export class AdminStoriesController {
  constructor(private readonly service: StoriesService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Post()
  create(@Body() dto: CreateStoryDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateStoryDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
