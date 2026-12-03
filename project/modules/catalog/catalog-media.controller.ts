import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  NotFoundException,
  UseGuards,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import { Public } from "../auth/public.decorator.js";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import { StorageService } from "../../common/services/Storage Service.js";
import { imageResponse } from "../../common/image-response.js";
@Controller()
export class CatalogMediaController {
  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
  ) {}
  @Public()
  @Get("media/:collection/:filename")
  @Header("X-Content-Type-Options", "nosniff")
  async publicImage(
    @Param("collection") collection: string,
    @Param("filename") name: string,
  ) {
    if (
      !["products", "sale-requests"].includes(collection) ||
      !/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(name)
    )
      throw new NotFoundException("Image not found");
    const key = `${collection}/${name}`;
    const [published] = await this.db.query(
      `SELECT 1 FROM product_images i JOIN products p ON p.id=i.product_id WHERE i.storage_key=$1 AND p.status='ACTIVE' AND p."deletedAt" IS NULL LIMIT 1`,
      [key],
    );
    if (!published) throw new NotFoundException("Image not found");
    return imageResponse(await this.storage.read(key));
  }
  @UseGuards(AdminAuthGuard)
  @Get("admin/products/:id/images/:image")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async adminImage(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("image", ParseUUIDPipe) image: string,
  ) {
    const [row] = await this.db.query(
      `SELECT storage_key FROM product_images WHERE id=$1 AND product_id=$2`,
      [image, id],
    );
    if (!row) throw new NotFoundException("Image not found");
    return imageResponse(await this.storage.read(row.storage_key));
  }
}
