import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { ListProductsQueryDto } from './dto/product.dto';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'List active products (category, search, inStockOnly, page, limit)' })
  list(@Query() q: ListProductsQueryDto) {
    return this.service.listPublic(q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Product detail + related products' })
  get(@Param('id', ParseIntPipe) id: number) {
    return this.service.getPublic(id);
  }
}
