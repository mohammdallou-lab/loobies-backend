import { Module } from "@nestjs/common";
import { ProductEntity } from "./entities/product.entity.js";
import { ProductImageEntity } from "./entities/product-image.entity.js";
import { ProductVariantEntity } from "./entities/product-variant.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CatalogController } from "./catalog.controller.js";
import { CatalogAdminService } from "./catalog.service.js";
import { LocalProductImageStorageService } from "../../common/interface/storage/local-product-image-storage.service.js";
import { PRODUCT_IMAGE_STORAGE } from "../../common/interface/storage/product-image-storage.port.js";
import { CommonModule } from "../../common/common.module.js";

import { AuthModule } from "../auth/auth.module.js";
import { InventoryModule } from "../inventory/inventory.module.js";
import { CatalogStockService } from "./catalog-stock.service.js";
import {
  PublicCatalogController,
  StorefrontCatalogController,
} from "./public-catalog.controller.js";
import { StorefrontCatalogService } from "./storefront-catalog.service.js";
import { CatalogMediaController } from "./catalog-media.controller.js";
import { StorageCleanupWorker } from "./storage-cleanup.worker.js";
import { OfferImagesService } from "./offer-images.service.js";

@Module({
  imports: [
    AuthModule,
    InventoryModule,
    TypeOrmModule.forFeature([
      ProductEntity,
      ProductImageEntity,
      ProductVariantEntity,
    ]),
    CommonModule,
  ],
  controllers: [
    CatalogController,
    PublicCatalogController,
    StorefrontCatalogController,
    CatalogMediaController,
  ],
  providers: [
    CatalogStockService,
    StorageCleanupWorker,
    OfferImagesService,
    {
      provide: PRODUCT_IMAGE_STORAGE,
      useClass: LocalProductImageStorageService,
    },
    CatalogAdminService,
    StorefrontCatalogService,
  ],
  exports: [CatalogStockService, StorefrontCatalogService],
})
export class CatalogModule {}
