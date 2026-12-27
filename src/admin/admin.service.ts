import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';

const ACCESS_TTL_SECONDS = 3600;

@Injectable()
export class AdminService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  toAdminUser(a: schema.AdminUser) {
    return {
      id: a.id,
      name: a.name,
      email: a.email,
      role: a.role,
      privileges: a.privileges ?? [],
      status: a.status,
      lastLogin: a.lastLogin,
    };
  }

  private generateTokens(admin: schema.AdminUser, rememberMe = false) {
    const payload = { sub: admin.id, email: admin.email, type: 'admin' };
    return {
      idToken: this.jwtService.sign(payload, {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: ACCESS_TTL_SECONDS,
      }),
      refreshToken: this.jwtService.sign(
        { ...payload, rememberMe },
        {
          secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
          expiresIn: rememberMe ? '30d' : '7d',
        },
      ),
      expiresIn: String(ACCESS_TTL_SECONDS),
    };
  }

  async login(email: string, password: string, rememberMe = false) {
    const admin = await this.db.query.adminUsers.findFirst({
      where: eq(schema.adminUsers.email, email.trim().toLowerCase()),
    });
    // same error for unknown email / bad password
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (admin.status !== 'active') {
      throw new UnauthorizedException('Your account is not active. Please contact an administrator.');
    }

    await this.db
      .update(schema.adminUsers)
      .set({ lastLogin: new Date() })
      .where(eq(schema.adminUsers.id, admin.id));

    return {
      message: 'Login successful',
      ...this.generateTokens(admin, rememberMe),
      user: this.toAdminUser(admin),
    };
  }

  async refresh(refreshToken: string) {
    let payload: any;
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    if (payload.type !== 'admin') throw new UnauthorizedException('Invalid refresh token');

    const admin = await this.db.query.adminUsers.findFirst({ where: eq(schema.adminUsers.id, payload.sub) });
    if (!admin || admin.status !== 'active') throw new UnauthorizedException('Account not available');

    return this.generateTokens(admin, !!payload.rememberMe);
  }
}
