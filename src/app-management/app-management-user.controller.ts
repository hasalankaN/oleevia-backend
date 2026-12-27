import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppManagementService } from './app-management.service';

@ApiTags('Settings')
@Controller('settings')
export class AppManagementUserController {
  constructor(private readonly service: AppManagementService) {}

  @Get()
  @ApiOperation({ summary: 'Public app settings + active bank accounts' })
  getSettings() {
    return this.service.getPublicSettings();
  }
}
