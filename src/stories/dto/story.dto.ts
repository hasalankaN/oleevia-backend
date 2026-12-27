import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateStoryDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(120)
  label: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(255)
  title: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString()
  caption?: string;

  @ApiProperty() @IsString() @IsNotEmpty()
  image: string;

  @ApiProperty() @IsString() @IsNotEmpty()
  thumb: string;

  @ApiProperty({ required: false, default: 'All', description: '"All" or a category name' })
  @IsOptional() @IsString() @MaxLength(120)
  targetCategory?: string;
}

export class UpdateStoryDto extends PartialType(CreateStoryDto) {}
