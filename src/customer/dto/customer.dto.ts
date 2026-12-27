import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpdateWishlistDto {
  @ApiProperty({ example: [1, 4, 7] })
  @IsArray() @ArrayMaxSize(500) @Type(() => Number) @IsInt({ each: true }) @Min(1, { each: true })
  productIds: number[];
}

export class AdminCustomersQueryDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(100)
  search?: string;

  @ApiProperty({ required: false, default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @ApiProperty({ required: false, default: 100 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  limit?: number;
}
