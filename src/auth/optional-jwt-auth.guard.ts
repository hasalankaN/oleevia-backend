import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { extractToken } from '../common/auth.util';

/** Attaches req.user when a valid customer token is present; never rejects (guest checkout). */
@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const token = extractToken(req, this.configService.get<string>('CUSTOMER_COOKIE_NAME') || 'oleeviya-customer-session');
    if (token) {
      try {
        const payload = this.jwtService.verify(token, { secret: this.configService.get<string>('JWT_SECRET') });
        if (payload.type === 'customer') req.user = payload;
      } catch {
        /* treat as guest */
      }
    }
    return true;
  }
}
