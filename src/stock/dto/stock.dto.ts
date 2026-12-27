import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional, IsString, MaxLength, ValidateIf, IsArray, ArrayUnique, ArrayMinSize } from 'class-validator';

export class AdminStockQueryDto {
  @ApiProperty({ required: false, enum: ['in_stock', 'low_stock', 'out_of_stock'] })
  @IsOptional() @IsIn(['in_stock', 'low_stock', 'out_of_stock'])
  status?: 'in_stock' | 'low_stock' | 'out_of_stock';

  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(100)
  search?: string;
}

export class UpdateStockDto {
  @ApiProperty({ enum: ['set', 'add'] })
  @IsIn(['set', 'add'])
  mode: 'set' | 'add';

  @ApiProperty({ required: false, type: [String], description: 'mode=set: the full size list' })
  @ValidateIf((o) => o.mode === 'set')
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsString({ each: true })
  sizes?: string[];

  @ApiProperty({ required: false, description: 'mode=set: exact quantities per size' })
  @ValidateIf((o) => o.mode === 'set')
  @IsObject()
  stockBySize?: Record<string, number>;

  @ApiProperty({ required: false, description: 'mode=add: increments per size' })
  @ValidateIf((o) => o.mode === 'add')
  @IsObject()
  deltaBySize?: Record<string, number>;
}
