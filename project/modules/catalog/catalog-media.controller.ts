import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  NotFoundException,
  UseGuards,
  Put,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { DataSource } from "typeorm";
import { Public } from "../auth/public.decorator.js";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import { StorageService } from "../../common/services/Storage Service.js";
import { imageResponse } from "../../common/image-response.js";
import { OfferImagesService } from "./offer-images.service.js";

const imageUploadLimits = {
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
};
const imageUploadSchema = {
  required: true,
  schema: {
    type: "object",
    required: ["image"],
    properties: { image: { type: "string", format: "binary" } },
  },
};
const imageUploadResponse = {
  schema: {
    type: "object",
    required: ["imageUrl"],
    properties: { imageUrl: { type: "string" } },
  },
};

const publishedImageQueries = new Map([
  [
    "products",
    `SELECT 1 FROM product_images i JOIN products p ON p.id=i.product_id WHERE i.storage_key=$1 AND p.status='ACTIVE' AND p."deletedAt" IS NULL LIMIT 1`,
  ],
  [
    "rental-models",
    `SELECT 1 FROM garment_models g WHERE g.image_storage_key=$1 AND g.status='ACTIVE'
    AND EXISTS(SELECT 1 FROM rental_price_options o WHERE o.garment_model_id=g.id AND o.active)
    AND EXISTS(SELECT 1 FROM garment_units u JOIN sizes s ON s.id=u.size_id AND s.is_active WHERE u.garment_model_id=g.id)`,
  ],
  [
    "sale-bundles",
    `SELECT 1 FROM sale_bundles b JOIN sizes s ON s.id=b.size_id AND s.is_active
    WHERE b.image_storage_key=$1 AND b.active AND b.ends_at>now()`,
  ],
  [
    "sham-cash",
    `SELECT 1 FROM system_settings WHERE section='points' AND value->>'shamCashQrStorageKey'=$1`,
  ],
]);
publishedImageQueries.set(
  "sale-requests",
  publishedImageQueries.get("products")!,
);

@Controller()
export class CatalogMediaController {
  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
    private readonly offerImages: OfferImagesService,
  ) {}
  @Public()
  @Get("media/:collection/:filename")
  @Header("X-Content-Type-Options", "nosniff")
  async publicImage(
    @Param("collection") collection: string,
    @Param("filename") name: string,
  ) {
    const query = publishedImageQueries.get(collection);
    if (!query || !/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(name))
      throw new NotFoundException("Image not found");
    const key = `${collection}/${name}`;
    const [published] = await this.db.query(query, [key]);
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

  @ApiTags("Admin Rentals")
  @ApiOperation({ summary: "Upload or replace a rental model cover image" })
  @UseGuards(AdminAuthGuard)
  @Put("admin/rentals/models/:id/image")
  @UseInterceptors(FileInterceptor("image", imageUploadLimits))
  @ApiConsumes("multipart/form-data")
  @ApiBody(imageUploadSchema)
  @ApiOkResponse(imageUploadResponse)
  rentalCover(
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.offerImages.replace("rental-models", id, file);
  }

  @ApiTags("Admin Rentals")
  @ApiOperation({ summary: "Preview an uploaded rental model cover" })
  @UseGuards(AdminAuthGuard)
  @Get("admin/rentals/models/:id/image")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async rentalPreview(@Param("id", ParseUUIDPipe) id: string) {
    return imageResponse(await this.offerImages.read("rental-models", id));
  }

  @ApiTags("Admin Sale Bundles")
  @ApiOperation({ summary: "Upload or replace a sale bundle cover image" })
  @UseGuards(AdminAuthGuard)
  @Put("admin/boxes/:id/image")
  @UseInterceptors(FileInterceptor("image", imageUploadLimits))
  @ApiConsumes("multipart/form-data")
  @ApiBody(imageUploadSchema)
  @ApiOkResponse(imageUploadResponse)
  bundleCover(
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.offerImages.replace("sale-bundles", id, file);
  }

  @ApiTags("Admin Sale Bundles")
  @ApiOperation({ summary: "Preview an uploaded sale bundle cover" })
  @UseGuards(AdminAuthGuard)
  @Get("admin/boxes/:id/image")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async bundlePreview(@Param("id", ParseUUIDPipe) id: string) {
    return imageResponse(await this.offerImages.read("sale-bundles", id));
  }
}
