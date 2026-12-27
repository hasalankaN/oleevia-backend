import { Injectable, Inject, ConflictException, UnauthorizedException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { EmailService } from '../email/email.service';
import { CustomerRegisterDto } from './dto/register.dto';
import { UpdateCustomerProfileDto } from './dto/update-profile.dto';

export const CUSTOMER_TOKEN_TTL_SECONDS = 7 * 24 * 3600;

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  toCustomerAccount(c: schema.Customer) {
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      address: c.address,
      createdAt: c.createdAt,
    };
  }

  private signToken(c: schema.Customer) {
    return this.jwtService.sign(
      { sub: c.id, email: c.email, type: 'customer' },
      { secret: this.configService.get<string>('JWT_SECRET'), expiresIn: CUSTOMER_TOKEN_TTL_SECONDS },
    );
  }

  async register(dto: CustomerRegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.db.query.customers.findFirst({ where: eq(schema.customers.email, email) });
    if (existing) throw new ConflictException('An account with this email already exists');

    const [created] = await this.db
      .insert(schema.customers)
      .values({
        name: dto.name.trim(),
        email,
        phone: dto.phone?.trim() || null,
        address: dto.address?.trim() || null,
        passwordHash: await bcrypt.hash(dto.password, 10),
      })
      .returning();

    void this.emailService.sendWelcomeEmail(created.email, created.name);
    return { user: this.toCustomerAccount(created), token: this.signToken(created) };
  }

  async login(emailInput: string, password: string) {
    const customer = await this.db.query.customers.findFirst({
      where: eq(schema.customers.email, emailInput.trim().toLowerCase()),
    });
    if (!customer || !(await bcrypt.compare(password, customer.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return { user: this.toCustomerAccount(customer), token: this.signToken(customer) };
  }

  async me(id: string) {
    const customer = await this.db.query.customers.findFirst({ where: eq(schema.customers.id, id) });
    if (!customer) throw new NotFoundException('Account not found');
    return { user: this.toCustomerAccount(customer) };
  }

  async updateProfile(id: string, dto: UpdateCustomerProfileDto) {
    const set: Partial<schema.Customer> = { updatedAt: new Date() };
    if (dto.name !== undefined) set.name = dto.name.trim();
    if (dto.phone !== undefined) set.phone = dto.phone.trim() || null;
    if (dto.address !== undefined) set.address = dto.address.trim() || null;

    const [updated] = await this.db.update(schema.customers).set(set).where(eq(schema.customers.id, id)).returning();
    if (!updated) throw new NotFoundException('Account not found');
    return { user: this.toCustomerAccount(updated) };
  }
}
