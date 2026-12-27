import { Controller, Post, Get, Patch, Body, UseGuards, Res, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AuthService, CUSTOMER_TOKEN_TTL_SECONDS } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { GetUser } from './get-user.decorator';
import { CustomerRegisterDto } from './dto/register.dto';
import { CustomerLoginDto } from './dto/login.dto';
import { UpdateCustomerProfileDto } from './dto/update-profile.dto';
import { clearAuthCookie, setAuthCookie } from '../common/auth.util';

@ApiTags('Customer Auth')
@Controller('auth/customer')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  private get cookieName() {
    return this.config.get<string>('CUSTOMER_COOKIE_NAME') || 'oleeviya-customer-session';
  }

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a customer account (optional - guests can check out)' })
  async register(@Body() dto: CustomerRegisterDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.register(dto);
    setAuthCookie(res, this.config, this.cookieName, result.token, CUSTOMER_TOKEN_TTL_SECONDS * 1000);
    return result;
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Customer login' })
  async login(@Body() dto: CustomerLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto.email, dto.password);
    setAuthCookie(res, this.config, this.cookieName, result.token, CUSTOMER_TOKEN_TTL_SECONDS * 1000);
    return result;
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer logout' })
  logout(@Res({ passthrough: true }) res: Response) {
    clearAuthCookie(res, this.config, this.cookieName);
    return { message: 'Signed out' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Current customer' })
  me(@GetUser('sub') id: string) {
    return this.authService.me(id);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update profile (name, phone, address)' })
  update(@GetUser('sub') id: string, @Body() dto: UpdateCustomerProfileDto) {
    return this.authService.updateProfile(id, dto);
  }
}
