import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, ForbiddenException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { eq } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { extractToken } from '../common/auth.util';

/**
 * Ensures the request is made by an authenticated, active admin.
 * Token: `Authorization: Bearer <idToken>` or the HTTP-only admin cookie.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    @Inject(DATABASE_CONNECTION) private db: NodePgDatabase<typeof schema>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const token = extractToken(req, this.configService.get<string>('ADMIN_COOKIE_NAME') || 'oleeviya-admin-session');
    if (!token) throw new UnauthorizedException('Missing authentication token');

    let payload: any;
    try {
      payload = this.jwtService.verify(token, { secret: this.configService.get<string>('JWT_SECRET') });
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    if (payload.type !== 'admin') throw new UnauthorizedException('Invalid token');

    const admin = await this.db.query.adminUsers.findFirst({ where: eq(schema.adminUsers.id, payload.sub) });
    if (!admin) throw new ForbiddenException('Access denied. Admin privileges required.');
    if (admin.status !== 'active') throw new UnauthorizedException('Your account is not active. Please contact an administrator.');

    req.user = payload;
    req.admin = admin;
    return true;
  }
}
