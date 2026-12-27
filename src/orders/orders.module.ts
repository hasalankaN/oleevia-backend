import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { AdminOrdersController } from './admin-orders.controller';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { AppManagementModule } from '../app-management/app-management.module';
import { EmailModule } from '../email/email.module';
import { FilesModule } from '../files/files.module';

@Module({
  imports: [AdminModule, AuthModule, AppManagementModule, EmailModule, FilesModule],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
