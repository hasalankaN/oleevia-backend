import * as schema from '../database/schema';

export function toProductDto(p: schema.Product, categoryName: string) {
  return {
    id: p.id,
    name: p.name,
    mobileName: p.mobileName,
    category: categoryName,
    categoryId: p.categoryId,
    price: Number(p.price),
    priceLKR: p.priceLKR,
    fabric: p.fabric,
    description: p.description,
    image1: p.image1,
    image2: p.image2,
    galleryImages: p.galleryImages ?? [],
    descriptionImages: p.descriptionImages ?? [],
    sizes: p.sizes ?? [],
    stockBySize: p.stockBySize ?? {},
    isActive: p.isActive,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
export type ProductDto = ReturnType<typeof toProductDto>;
