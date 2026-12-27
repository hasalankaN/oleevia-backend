import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { AdminModule } from '../admin/admin.module';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [AdminModule, OrdersModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
