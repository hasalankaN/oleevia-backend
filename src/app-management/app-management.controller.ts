import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppManagementService } from './app-management.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { CreateBankAccountDto, UpdateBankAccountDto } from './dto/bank-account.dto';
import { AdminGuard } from '../admin/admin.guard';
import { PrivilegeGuard } from '../admin/privilege.guard';
import { RequirePrivileges } from '../admin/require-privileges.decorator';

@ApiTags('Admin App Management')
@ApiBearerAuth()
@UseGuards(AdminGuard, PrivilegeGuard)
@RequirePrivileges('app_management')
@Controller('admin')
export class AppManagementController {
  constructor(private readonly service: AppManagementService) {}

  @Get('settings')
  @ApiOperation({ summary: 'Get settings (admin view)' })
  async getSettings() {
    return { appSettings: await this.service.toSettingsDto(await this.service.getSettings()) };
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update app settings (theme, banner, payment methods, currency, ...)' })
  updateSettings(@Body() dto: UpdateSettingsDto) {
    return this.service.updateSettings(dto);
  }

  @Get('bank-accounts')
  listBankAccounts() {
    return this.service.listBankAccounts();
  }

  @Post('bank-accounts')
  createBankAccount(@Body() dto: CreateBankAccountDto) {
    return this.service.createBankAccount(dto);
  }

  @Patch('bank-accounts/:id')
  updateBankAccount(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBankAccountDto) {
    return this.service.updateBankAccount(id, dto);
  }

  @Delete('bank-accounts/:id')
  deleteBankAccount(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteBankAccount(id);
  }
}
