import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsBoolean, IsString } from 'class-validator';

export class AdminLoginDto {
  @ApiProperty({ example: 'admin@oleeviya.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'plainpassword' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({ required: false, example: false })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
