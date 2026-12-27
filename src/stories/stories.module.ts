import { Module } from '@nestjs/common';
import { StoriesService } from './stories.service';
import { StoriesController } from './stories.controller';
import { AdminStoriesController } from './admin-stories.controller';
import { AdminModule } from '../admin/admin.module';
import { CategoriesModule } from '../categories/categories.module';

@Module({
  imports: [AdminModule, CategoriesModule],
  controllers: [StoriesController, AdminStoriesController],
  providers: [StoriesService],
  exports: [StoriesService],
})
export class StoriesModule {}
