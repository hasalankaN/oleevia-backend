import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { asc, eq } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { CreateBankAccountDto, UpdateBankAccountDto } from './dto/bank-account.dto';
import { FilesService } from '../files/files.service';
import type { HeroSlide } from '../database/schema';

@Injectable()
export class AppManagementService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>,
    private readonly files: FilesService,
  ) {}

  /** Singleton row; created on first access if the seed was not run. */
  async getSettings(): Promise<schema.AppSettings> {
    const existing = await this.db.query.appSettings.findFirst({ where: eq(schema.appSettings.id, 'default') });
    if (existing) return existing;
    await this.db.insert(schema.appSettings).values({ id: 'default' }).onConflictDoNothing();
    return (await this.db.query.appSettings.findFirst({ where: eq(schema.appSettings.id, 'default') }))!;
  }

  async toSettingsDto(s: schema.AppSettings, activeSlidesOnly = false) {
    const slides = activeSlidesOnly ? s.heroSlides.filter((slide) => slide.active) : s.heroSlides;
    return {
      christmasThemeEnabled: s.christmasThemeEnabled,
      snowIntensity: s.snowIntensity,
      showHolidayBanner: s.showHolidayBanner,
      holidayBannerText: s.holidayBannerText,
      enabledPaymentMethods: s.enabledPaymentMethods,
      defaultCurrency: s.defaultCurrency,
      exchangeRateLKR: s.exchangeRateLKR,
      shippingThresholdUSD: Number(s.shippingThresholdUSD),
      heroSlides: await Promise.all(
        [...slides]
          .sort((a, b) => a.order - b.order)
          .map(async (slide): Promise<HeroSlide> => ({
            ...slide,
            image: (await this.files.refreshUrl(slide.image)) ?? slide.image,
          })),
      ),
      updatedAt: s.updatedAt,
    };
  }

  toBankAccountDto(b: schema.BankAccount) {
    return {
      id: b.id,
      bankName: b.bankName,
      branch: b.branch,
      accountName: b.accountName,
      accountNumber: b.accountNumber,
      notes: b.notes,
      active: b.active,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    };
  }

  /** Public payload: settings + only active bank accounts */
  async getPublicSettings() {
    const [settings, banks] = await Promise.all([
      this.getSettings(),
      this.db.select().from(schema.bankAccounts).where(eq(schema.bankAccounts.active, true)).orderBy(asc(schema.bankAccounts.createdAt)),
    ]);
    return { ...(await this.toSettingsDto(settings, true)), bankAccounts: banks.map((b) => this.toBankAccountDto(b)) };
  }

  async updateSettings(dto: UpdateSettingsDto) {
    if (dto.heroSlides?.some((slide) => !this.files.isOwnedUrl(slide.image))) {
      throw new BadRequestException('Hero slide images must be owned file URLs');
    }
    await this.getSettings();
    const set: Partial<schema.AppSettings> = { updatedAt: new Date() };
    if (dto.christmasThemeEnabled !== undefined) set.christmasThemeEnabled = dto.christmasThemeEnabled;
    if (dto.snowIntensity !== undefined) set.snowIntensity = dto.snowIntensity;
    if (dto.showHolidayBanner !== undefined) set.showHolidayBanner = dto.showHolidayBanner;
    if (dto.holidayBannerText !== undefined) set.holidayBannerText = dto.holidayBannerText;
    if (dto.enabledPaymentMethods !== undefined) set.enabledPaymentMethods = dto.enabledPaymentMethods;
    if (dto.defaultCurrency !== undefined) set.defaultCurrency = dto.defaultCurrency;
    if (dto.exchangeRateLKR !== undefined) set.exchangeRateLKR = dto.exchangeRateLKR;
    if (dto.shippingThresholdUSD !== undefined) set.shippingThresholdUSD = dto.shippingThresholdUSD.toFixed(2);
    if (dto.heroSlides !== undefined) set.heroSlides = dto.heroSlides;

    const [updated] = await this.db.update(schema.appSettings).set(set).where(eq(schema.appSettings.id, 'default')).returning();
    return { appSettings: await this.toSettingsDto(updated) };
  }

  /* ---------------- bank accounts ---------------- */
  async listBankAccounts() {
    const rows = await this.db.select().from(schema.bankAccounts).orderBy(asc(schema.bankAccounts.createdAt));
    return { items: rows.map((b) => this.toBankAccountDto(b)) };
  }

  async createBankAccount(dto: CreateBankAccountDto) {
    const [row] = await this.db
      .insert(schema.bankAccounts)
      .values({
        bankName: dto.bankName.trim(),
        branch: dto.branch.trim(),
        accountName: dto.accountName.trim(),
        accountNumber: dto.accountNumber.trim(),
        notes: dto.notes?.trim() || null,
        active: dto.active ?? true,
      })
      .returning();
    return { bankAccount: this.toBankAccountDto(row) };
  }

  async updateBankAccount(id: string, dto: UpdateBankAccountDto) {
    const set: Partial<schema.BankAccount> = { updatedAt: new Date() };
    if (dto.bankName !== undefined) set.bankName = dto.bankName.trim();
    if (dto.branch !== undefined) set.branch = dto.branch.trim();
    if (dto.accountName !== undefined) set.accountName = dto.accountName.trim();
    if (dto.accountNumber !== undefined) set.accountNumber = dto.accountNumber.trim();
    if (dto.notes !== undefined) set.notes = dto.notes.trim() || null;
    if (dto.active !== undefined) set.active = dto.active;

    const [row] = await this.db.update(schema.bankAccounts).set(set).where(eq(schema.bankAccounts.id, id)).returning();
    if (!row) throw new NotFoundException('Bank account not found');
    return { bankAccount: this.toBankAccountDto(row) };
  }

  async deleteBankAccount(id: string) {
    const rows = await this.db.delete(schema.bankAccounts).where(eq(schema.bankAccounts.id, id)).returning({ id: schema.bankAccounts.id });
    if (!rows.length) throw new NotFoundException('Bank account not found');
    return { deleted: true };
  }
}
