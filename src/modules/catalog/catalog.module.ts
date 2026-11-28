import { Module } from '@nestjs/common';
import { ProductEntity } from './entities/product.entity.js';
import { ProductImageEntity } from './entities/product-image.entity.js';
import { ProductVariantEntity } from './entities/product-variant.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductEntity,
      ProductImageEntity,
      ProductVariantEntity,
    ]),
  ],
})
export class CatalogModule {}
