import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminGuard } from './admin.guard';
import { PrivilegeGuard } from './privilege.guard';

@Module({
  controllers: [AdminController],
  providers: [AdminService, AdminGuard, PrivilegeGuard],
  exports: [AdminService, AdminGuard, PrivilegeGuard],
})
export class AdminModule {}
