import { Module } from '@nestjs/common';
import { StockService } from './stock.service';
import { AdminStockController } from './admin-stock.controller';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [AdminModule],
  controllers: [AdminStockController],
  providers: [StockService],
  exports: [StockService],
})
export class StockModule {}
