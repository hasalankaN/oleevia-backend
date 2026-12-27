import { Controller, Post, Body, Get, UseGuards, Req, Res, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AdminService } from './admin.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { AdminRefreshTokenDto } from './dto/refresh-token.dto';
import { AdminGuard } from './admin.guard';
import { clearAuthCookie, setAuthCookie } from '../common/auth.util';

@ApiTags('Admin Auth')
@Controller('admin/auth')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly config: ConfigService,
  ) {}

  private get cookieName() {
    return this.config.get<string>('ADMIN_COOKIE_NAME') || 'oleeviya-admin-session';
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Admin login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  async login(@Body() dto: AdminLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.adminService.login(dto.email, dto.password, dto.rememberMe || false);
    setAuthCookie(res, this.config, this.cookieName, result.idToken, 3600 * 1000);
    return result;
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Refresh admin tokens' })
  async refresh(@Body() dto: AdminRefreshTokenDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.adminService.refresh(dto.refreshToken);
    setAuthCookie(res, this.config, this.cookieName, result.idToken, 3600 * 1000);
    return result;
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Admin logout (clears session cookie)' })
  async logout(@Res({ passthrough: true }) res: Response) {
    clearAuthCookie(res, this.config, this.cookieName);
    return { message: 'Logged out' };
  }

  @Get('me')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Current admin' })
  me(@Req() req: any) {
    return { user: this.adminService.toAdminUser(req.admin) };
  }
}
