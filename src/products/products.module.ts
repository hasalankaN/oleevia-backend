import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { AdminProductsController } from './admin-products.controller';
import { AdminModule } from '../admin/admin.module';
import { CategoriesModule } from '../categories/categories.module';
import { AppManagementModule } from '../app-management/app-management.module';

@Module({
  imports: [AdminModule, CategoriesModule, AppManagementModule],
  controllers: [ProductsController, AdminProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
