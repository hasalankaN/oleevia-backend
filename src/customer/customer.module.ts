import { Module } from '@nestjs/common';
import { CustomerService } from './customer.service';
import { CustomerController } from './customer.controller';
import { AdminCustomersController } from './admin-customers.controller';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [AdminModule, AuthModule, OrdersModule],
  controllers: [CustomerController, AdminCustomersController],
  providers: [CustomerService],
})
export class CustomerModule {}
