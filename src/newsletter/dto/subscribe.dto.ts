import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional } from 'class-validator';

export class SubscribeDto {
  @ApiProperty({ example: 'customer@example.com' })
  @IsEmail()
  email: string;
}

export class NewsletterExportQueryDto {
  @ApiProperty({ required: false, enum: ['json', 'csv'] })
  @IsOptional() @IsIn(['json', 'csv'])
  format?: 'json' | 'csv';
}
