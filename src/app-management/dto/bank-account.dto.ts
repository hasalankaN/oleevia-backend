import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateBankAccountDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(150)
  bankName: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(150)
  branch: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(150)
  accountName: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(60)
  accountNumber: string;

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(1000)
  notes?: string;

  @ApiProperty({ required: false, default: true }) @IsOptional() @IsBoolean()
  active?: boolean;
}

export class UpdateBankAccountDto extends PartialType(CreateBankAccountDto) {}
