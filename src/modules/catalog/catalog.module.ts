import { Module } from "@nestjs/common";
import { ProductEntity } from "./entities/product.entity.js";
import { ProductImageEntity } from "./entities/product-image.entity.js";
import { ProductVariantEntity } from "./entities/product-variant.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ProductsService } from "./products.service.js";
import { ProductsController } from "./prodcuts.controller.js";
import { UserEntity } from "../users/entities/user.entity.js";
import { SizeEntity } from "../sizes/entities/size.entity.js";
import { LocalProductImageStorageService } from "../../common/interface/storage/local-product-image-storage.service.js";
import { PRODUCT_IMAGE_STORAGE } from "../../common/interface/storage/product-image-storage.port.js";

import { AdminAuthGuard } from "../auth/auth.guard.js";
import { AuthModule } from "../auth/auth.module.js";

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      ProductEntity,
      ProductImageEntity,
      ProductVariantEntity,
      SizeEntity,
      UserEntity,
    ]),
  ],
  controllers: [ProductsController],
  providers: [
    ProductsService,
    AdminAuthGuard,

    LocalProductImageStorageService,
    {
      provide: PRODUCT_IMAGE_STORAGE,
      useExisting: LocalProductImageStorageService,
    },
  ],
  exports: [ProductsService],
})
export class CatalogModule {}
