import { Module } from '@nestjs/common';
import { StorefrontController } from './storefront.controller';
import { CategoriesModule } from '../categories/categories.module';
import { ProductsModule } from '../products/products.module';
import { StoriesModule } from '../stories/stories.module';
import { AppManagementModule } from '../app-management/app-management.module';

@Module({
  imports: [CategoriesModule, ProductsModule, StoriesModule, AppManagementModule],
  controllers: [StorefrontController],
})
export class StorefrontModule {}
