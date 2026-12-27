import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Dresses' }) @IsString() @IsNotEmpty() @MaxLength(120)
  name: string;

  @ApiProperty({ example: '01 / Signature' }) @IsString() @IsNotEmpty() @MaxLength(120)
  tag: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(255)
  subtitle?: string;

  @ApiProperty({ description: 'Cover image URL (from POST /admin/upload)' }) @IsString() @IsNotEmpty()
  image: string;

  @ApiProperty({ required: false, default: true }) @IsOptional() @IsBoolean()
  featured?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}

export class DeleteCategoryQueryDto {
  @ApiProperty({ required: false, description: 'Move products to this category before deleting' })
  @IsOptional() @IsUUID()
  reassignTo?: string;
}

export class ListCategoriesQueryDto {
  @ApiProperty({ required: false, example: 'true' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  featured?: boolean;
}
