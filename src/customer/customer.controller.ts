import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CustomerService } from './customer.service';
import { OrdersService } from '../orders/orders.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GetUser } from '../auth/get-user.decorator';
import { UpdateWishlistDto } from './dto/customer.dto';

@ApiTags('Customer')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('customer')
export class CustomerController {
  constructor(
    private readonly service: CustomerService,
    private readonly orders: OrdersService,
  ) {}

  @Get('orders')
  myOrders(@GetUser('sub') id: string, @GetUser('email') email: string) {
    return this.orders.listForCustomer(id, email);
  }

  @Get('wishlist')
  getWishlist(@GetUser('sub') id: string) {
    return this.service.getWishlist(id);
  }

  @Put('wishlist')
  setWishlist(@GetUser('sub') id: string, @Body() dto: UpdateWishlistDto) {
    return this.service.setWishlist(id, dto.productIds);
  }
}
