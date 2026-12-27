import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, Max, MaxLength, Min,
} from 'class-validator';

const toBool = ({ value }: { value: any }) => (value === 'true' || value === true ? true : value === 'false' || value === false ? false : value);

export class CreateProductDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(255)
  name: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(255)
  mobileName?: string;

  @ApiProperty({ description: 'Category name' }) @IsString() @IsNotEmpty()
  category: string;

  @ApiProperty({ description: 'Price in USD' }) @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(99999999)
  price: number;

  @ApiProperty({ required: false, description: 'Defaults to round(price * exchangeRateLKR)' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  priceLKR?: number;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(255)
  fabric?: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString()
  description?: string;

  @ApiProperty() @IsString() @IsNotEmpty()
  image1: string;

  @ApiProperty({ required: false, type: [String], description: 'Max 4' })
  @IsOptional() @IsArray() @ArrayMaxSize(4, { message: 'galleryImages can contain at most 4 images' }) @IsString({ each: true })
  galleryImages?: string[];

  @ApiProperty({ required: false, type: [String] })
  @IsOptional() @IsArray() @IsString({ each: true })
  descriptionImages?: string[];

  @ApiProperty({ required: false, type: [String], example: ['XS', 'S', 'M'] })
  @IsOptional() @IsArray() @ArrayUnique() @IsString({ each: true }) @MaxLength(40, { each: true })
  sizes?: string[];

  @ApiProperty({ required: false, example: { XS: 5, S: 10 } })
  @IsOptional() @IsObject()
  stockBySize?: Record<string, number>;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {
  @ApiProperty({ required: false, description: 'Restore an archived product' })
  @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class ListProductsQueryDto {
  @ApiProperty({ required: false, example: 'All' }) @IsOptional() @IsString()
  category?: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(100)
  search?: string;

  @ApiProperty({ required: false }) @IsOptional() @Transform(toBool) @IsBoolean()
  inStockOnly?: boolean;

  @ApiProperty({ required: false, default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @ApiProperty({ required: false, default: 50 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200)
  limit?: number;
}

export class AdminListProductsQueryDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString()
  category?: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(100)
  search?: string;

  @ApiProperty({ required: false }) @IsOptional() @Transform(toBool) @IsBoolean()
  includeInactive?: boolean;
}
