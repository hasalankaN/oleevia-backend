import { ApiProperty } from '@nestjs/swagger';

/** Standard error body: { error, code, details? } */
export class ErrorResponseDto {
  @ApiProperty({ example: 'Human-readable message' })
  error: string;

  @ApiProperty({ example: 'BAD_REQUEST' })
  code: string;

  @ApiProperty({ required: false })
  details?: any;
}
