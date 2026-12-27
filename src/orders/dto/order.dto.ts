import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { CURRENCY_CODES, ORDER_DECISIONS, ORDER_STATUSES, PAYMENT_METHODS } from '../../database/schema';
import type { CurrencyCode, OrderStatus, PaymentMethod } from '../../database/schema';

export class OrderItemInputDto {
  @ApiProperty({ example: 1 }) @Type(() => Number) @IsInt() @Min(1)
  productId: number;

  @ApiProperty({ example: 'M' }) @IsString() @IsNotEmpty() @MaxLength(40)
  size: string;

  @ApiProperty({ example: 2 }) @Type(() => Number) @IsInt() @Min(1) @Max(100)
  qty: number;
}

export class CreateOrderDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(150)
  customerName: string;

  @ApiProperty() @IsEmail()
  customerEmail: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(30)
  phone: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(1000)
  shippingAddress: string;

  @ApiProperty({ enum: PAYMENT_METHODS }) @IsIn(PAYMENT_METHODS as readonly string[])
  paymentMethod: PaymentMethod;

  @ApiProperty({ required: false, description: 'Required for Online Bank Transfer (URL from POST /orders/upload-slip)' })
  @IsOptional() @IsString() @MaxLength(2048)
  bankSlipImage?: string;

  @ApiProperty({ required: false, enum: CURRENCY_CODES }) @IsOptional() @IsIn(CURRENCY_CODES as readonly string[])
  currency?: CurrencyCode;

  @ApiProperty({ type: [OrderItemInputDto] })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => OrderItemInputDto)
  items: OrderItemInputDto[];
}

export class ReviewOrderDto {
  @ApiProperty({ enum: ['Accepted', 'Rejected'] }) @IsIn(['Accepted', 'Rejected'])
  decision: 'Accepted' | 'Rejected';

  @ApiProperty() @IsBoolean()
  slipInspected: boolean;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(1000)
  note?: string;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: ORDER_STATUSES }) @IsIn(ORDER_STATUSES as readonly string[])
  status: OrderStatus;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(120)
  trackingCode?: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(120)
  estimatedDelivery?: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(1000)
  note?: string;
}

export class AdminOrdersQueryDto {
  @ApiProperty({ required: false, enum: ORDER_STATUSES }) @IsOptional() @IsIn(ORDER_STATUSES as readonly string[])
  status?: OrderStatus;

  @ApiProperty({ required: false, enum: ORDER_DECISIONS }) @IsOptional() @IsIn(ORDER_DECISIONS as readonly string[])
  decision?: 'Pending' | 'Accepted' | 'Rejected';

  @ApiProperty({ required: false, enum: PAYMENT_METHODS }) @IsOptional() @IsIn(PAYMENT_METHODS as readonly string[])
  paymentMethod?: PaymentMethod;

  @ApiProperty({ required: false, description: 'Order ID, customer name or email' }) @IsOptional() @IsString() @MaxLength(100)
  search?: string;

  @ApiProperty({ required: false, default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @ApiProperty({ required: false, default: 100 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  limit?: number;
}

export class TrackOrderParamDto {
  @Matches(/^[A-Za-z0-9-]{3,32}$/, { message: 'Invalid order id' })
  @Transform(({ value }) => String(value).trim().toUpperCase())
  orderId: string;
}
