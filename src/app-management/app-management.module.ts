import { Module } from '@nestjs/common';
import { AppManagementService } from './app-management.service';
import { AppManagementController } from './app-management.controller';
import { AppManagementUserController } from './app-management-user.controller';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [AdminModule],
  controllers: [AppManagementController, AppManagementUserController],
  providers: [AppManagementService],
  exports: [AppManagementService],
})
export class AppManagementModule {}
