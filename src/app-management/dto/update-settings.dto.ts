import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { CURRENCY_CODES, PAYMENT_METHODS, SNOW_INTENSITIES } from '../../database/schema';
import type { CurrencyCode, PaymentMethod, SnowIntensity } from '../../database/schema';

export class UpdateSettingsDto {
  @ApiProperty({ required: false }) @IsOptional() @IsBoolean()
  christmasThemeEnabled?: boolean;

  @ApiProperty({ required: false, enum: SNOW_INTENSITIES }) @IsOptional() @IsIn(SNOW_INTENSITIES as readonly string[])
  snowIntensity?: SnowIntensity;

  @ApiProperty({ required: false }) @IsOptional() @IsBoolean()
  showHolidayBanner?: boolean;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(500)
  holidayBannerText?: string;

  @ApiProperty({ required: false, enum: PAYMENT_METHODS, isArray: true })
  @IsOptional() @IsArray() @ArrayMinSize(1, { message: 'At least one payment method must remain enabled' }) @ArrayUnique()
  @IsIn(PAYMENT_METHODS as readonly string[], { each: true })
  enabledPaymentMethods?: PaymentMethod[];

  @ApiProperty({ required: false, enum: CURRENCY_CODES }) @IsOptional() @IsIn(CURRENCY_CODES as readonly string[])
  defaultCurrency?: CurrencyCode;

  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1)
  exchangeRateLKR?: number;

  @ApiProperty({ required: false }) @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  shippingThresholdUSD?: number;
}
