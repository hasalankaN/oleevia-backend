import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CategoriesService } from '../categories/categories.service';
import { ProductsService } from '../products/products.service';
import { StoriesService } from '../stories/stories.service';
import { AppManagementService } from '../app-management/app-management.service';

@ApiTags('Storefront')
@Controller('storefront')
export class StorefrontController {
  constructor(
    private readonly categories: CategoriesService,
    private readonly products: ProductsService,
    private readonly stories: StoriesService,
    private readonly settings: AppManagementService,
  ) {}

  @Get('bootstrap')
  @ApiOperation({ summary: 'Initial payload to hydrate the customer storefront' })
  async bootstrap() {
    const [categories, products, stories, appSettings] = await Promise.all([
      this.categories.listItems(),
      this.products.listAllActive(),
      this.stories.list(),
      this.settings.getPublicSettings(),
    ]);
    return { categories, products, stories: stories.items, appSettings };
  }
}
