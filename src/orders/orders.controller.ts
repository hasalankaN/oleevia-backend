import {
  BadRequestException, Body, Controller, Get, Param, Post, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { OrdersService } from './orders.service';
import { CreateOrderDto, TrackOrderParamDto } from './dto/order.dto';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { GetUser } from '../auth/get-user.decorator';
import { FilesService, MAX_UPLOAD_BYTES } from '../files/files.service';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly files: FilesService,
  ) {}

  @Post('upload-slip')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Upload a bank transfer slip (jpeg/png/webp/pdf, max 5MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  async uploadSlip(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded');
    const { url } = await this.files.uploadFile(file, {
      folder: 'slips',
      allowed: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    });
    return { url };
  }

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Place an order (guest or logged-in customer)' })
  create(@Body() dto: CreateOrderDto, @GetUser('sub') customerId?: string) {
    return this.orders.create(dto, customerId);
  }

  @Get('track/:orderId')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Public order tracking (contact details are masked)' })
  track(@Param() params: TrackOrderParamDto) {
    return this.orders.track(params.orderId);
  }
}
