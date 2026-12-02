import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository, SelectQueryBuilder } from "typeorm";
import { ProductEntity } from "./entities/product.entity.js";
import { ProductStatsDto } from "./dto/ProductStatsDto/product-stats.dto.js";
import { GetAdminProductsQueryDto } from "./dto/Query DTO/get-admin-products-query.dto.js";
import { ProductCondition } from "./enum/ProductCondition.enum.js";
import { ProductStatus } from "./enum/productStatus.enum.js";
import { CreateAdminProductDto } from "./dto/AdminProductListResponseDto/create-admin-product.dto.js";
import { PRODUCT_IMAGE_STORAGE } from "../../common/interface/storage/product-image-storage.port.js";
import type { ProductImageStoragePort } from "../../common/interface/storage/product-image-storage.port.js";
import { ProductVariantEntity } from "./entities/product-variant.entity.js";
import { ProductImageEntity } from "./entities/product-image.entity.js";
import { randomUUID } from "crypto";
import { UpdateAdminProductDto } from "./dto/AdminProductListResponseDto/update-admin-product.dto.js";
import { PRODUCT_TRANSITIONS, type ProductAction } from "./product-status.js";
import { ProductModelResponseDto } from "./dto/responses/product-model-response.dto.js";
import { StorageService } from "../../common/services/Storage Service.js";

const LOW_STOCK_THRESHOLD = 5;

export interface AdminProductsResult {
  rows: ProductEntity[];
  total: number;
  page: number;
  pages: number;
  size: number;
  stats?: ProductStatsDto;
}

interface ProductStatsRaw {
  total: string;
  active: string;
  inactive: string;
  draft: string;
  archived: string;
  inStock: string;
  lowStock: string;
  outOfStock: string;
}

@Injectable()
export class CatalogAdminService {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly productRepository: Repository<ProductEntity>,
    private readonly dataSource: DataSource,
    @Inject(PRODUCT_IMAGE_STORAGE)
    private readonly imageStorage: ProductImageStoragePort,

    private readonly storageService: StorageService,
  ) {}

  async getAdminProducts(
    params: GetAdminProductsQueryDto = {},
    options: { includeStats?: boolean } = {},
  ): Promise<AdminProductsResult> {
    const page = params.page ?? 1;
    const size = params.size ?? 10;
    const skip = (page - 1) * size;

    const query = this.productRepository.createQueryBuilder("product");

    this.applyFilters(query, params);

    // Count products after filtering, before pagination.
    const total = await query.getCount();

    // Load relations needed by the response.
    const rowsQuery = query
      .clone()
      .leftJoinAndSelect("product.images", "image")
      .leftJoinAndSelect("product.variants", "variant");

    this.applySorting(rowsQuery, params.sort);

    const [rows] = await rowsQuery.skip(skip).take(size).getManyAndCount();

    const result: AdminProductsResult = {
      rows,
      total,
      page,
      pages: Math.ceil(total / size),
      size,
    };

    if (options.includeStats) {
      result.stats = await this.getProductStats(query);
    }

    return result;
  }

  async getAdminProductById(id: string): Promise<ProductModelResponseDto> {
    const product = await this.productRepository
      .createQueryBuilder("product")
      .withDeleted()
      .leftJoinAndSelect("product.seller", "seller")
      .leftJoinAndSelect("product.images", "image")
      .leftJoinAndSelect("product.variants", "variant")
      .where("product.id = :id", { id })
      .orderBy("image.sortOrder", "ASC")
      .getOne();

    if (!product) {
      throw new NotFoundException("Product not found.");
    }

    if (!product) {
      throw new NotFoundException("Product not found.");
    }

    const variants = product.variants ?? [];

    const totalStock = variants.reduce(
      (total, variant) => total + variant.availableQty,
      0,
    );

    const prices = variants.map((variant) => variant.pricePoints);

    const getMin = (values: (number | null)[]): number | null => {
      const defined = values.filter((value): value is number => value !== null);

      return defined.length > 0 ? Math.min(...defined) : null;
    };

    const getMax = (values: (number | null)[]): number | null => {
      const defined = values.filter((value): value is number => value !== null);

      return defined.length > 0 ? Math.max(...defined) : null;
    };

    return {
      id: product.id,

      sellerId: product.seller.id,
      sellerName: product.seller.name,

      name: product.name,
      description: product.description,

      condition: product.condition === ProductCondition.NEW ? "new" : "used",

      price: prices.length > 0 ? Math.min(...prices) : null,

      stock: totalStock,
      availableStock: totalStock,

      minAge: getMin(variants.map((variant) => variant.minAgeMonths)),

      maxAge: getMax(variants.map((variant) => variant.maxAgeMonths)),

      minHeight: getMin(variants.map((variant) => variant.minHeightCm)),

      maxHeight: getMax(variants.map((variant) => variant.maxHeightCm)),

      status: product.status,

      images: [...(product.images ?? [])]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((image) => image.storageKey),

      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }
  async exportAdminProducts(
    params: GetAdminProductsQueryDto = {},
  ): Promise<string> {
    const query = this.productRepository
      .createQueryBuilder("product")
      .leftJoinAndSelect("product.seller", "seller")
      .leftJoinAndSelect("product.images", "image")
      .leftJoinAndSelect("product.variants", "variant")
      .leftJoinAndSelect("variant.size", "size");

    this.applyFilters(query, params);
    this.applySorting(query, params.sort);

    // Export all matching products without pagination.
    const products = await query.getMany();

    const headers = [
      "id",
      "name",
      "description",
      "condition",
      "status",
      "seller_id",
      "created_at",
      "variants",
      "images",
    ];

    const records = products.map((product) => {
      const variants = [...(product.variants ?? [])]
        .sort((a, b) => a.sku.localeCompare(b.sku))
        .map((variant) => ({
          sku: variant.sku,
          size_id: variant.size?.id ?? "",
          price_points: variant.pricePoints,
          available_qty: variant.availableQty,
          min_age_months: variant.minAgeMonths,
          max_age_months: variant.maxAgeMonths,
          min_height_cm: variant.minHeightCm,
          max_height_cm: variant.maxHeightCm,
        }));

      const images = [...(product.images ?? [])]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((image) => ({
          storage_key: image.storageKey,
          sort_order: image.sortOrder,
        }));

      return [
        product.id,
        product.name,
        product.description,
        product.condition,
        product.status,
        product.seller?.id ?? "",
        product.createdAt.toISOString(),
        JSON.stringify(variants),
        JSON.stringify(images),
      ];
    });

    const csvRows = [headers, ...records].map((row) =>
      row.map((value) => this.escapeCsvCell(value)).join(","),
    );

    // UTF-8 BOM for Excel compatibility.
    return `\uFEFF${csvRows.join("\r\n")}\r\n`;
  }

  private escapeCsvCell(value: unknown): string {
    let text = value == null ? "" : String(value);

    // Prevent CSV formula injection for user-controlled text.
    if (typeof value === "string" && /^[\t\r\n ]*[=+\-@]/.test(text)) {
      text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
  }
  async performProductAction(
    id: string,
    action: ProductAction,
  ): Promise<ProductModelResponseDto> {
    const transition = PRODUCT_TRANSITIONS[action];

    if (!transition) {
      throw new BadRequestException(`Unknown product action: ${action}`);
    }

    const result = await this.productRepository
      .createQueryBuilder()
      .update(ProductEntity)
      .set({
        status: transition.to,
      })
      .where("id = :id", { id })
      .andWhere("status IN (:...allowedStatuses)", {
        allowedStatuses: transition.from,
      })
      .execute();

    if (result.affected === 0) {
      const productExists = await this.productRepository.existsBy({ id });

      if (!productExists) {
        throw new NotFoundException(`Product with ID ${id} not found.`);
      }

      throw new ConflictException(
        `Cannot perform "${action}" on a product with its current status.`,
      );
    }

    return this.getAdminProductById(id);
  }
  private applyFilters(
    query: SelectQueryBuilder<ProductEntity>,
    params: GetAdminProductsQueryDto,
  ): void {
    // Search by product name or description.
    if (params.q?.trim()) {
      query.andWhere(
        `(
          product.name ILIKE :search
          OR product.description ILIKE :search
        )`,
        {
          search: `%${params.q.trim()}%`,
        },
      );
    }

    // Seller filter.
    if (params.sellerId) {
      query.andWhere("product.seller.id = :sellerId", {
        sellerId: params.sellerId,
      });
    }

    // Product condition.
    if (params.condition) {
      const condition =
        params.condition === "new"
          ? ProductCondition.NEW
          : ProductCondition.USED;

      query.andWhere("product.condition = :condition", {
        condition,
      });
    }

    // Product status.
    if (params.status) {
      query.andWhere("product.status = :status", {
        status: params.status,
      });
    }

    // Creation date range.
    if (params.dateFrom) {
      query.andWhere("product.createdAt >= :dateFrom", {
        dateFrom: params.dateFrom,
      });
    }

    if (params.dateTo) {
      query.andWhere("product.createdAt <= :dateTo", {
        dateTo: params.dateTo,
      });
    }

    // Variant filters.
    const hasVariantFilters =
      params.ageFrom !== undefined ||
      params.ageTo !== undefined ||
      params.heightFrom !== undefined ||
      params.heightTo !== undefined ||
      params.priceFrom !== undefined ||
      params.priceTo !== undefined;

    if (hasVariantFilters) {
      const conditions: string[] = [];
      const parameters: Record<string, number> = {};

      if (params.ageFrom !== undefined) {
        conditions.push(
          "(pv.max_age_months IS NULL OR pv.max_age_months >= :ageFrom)",
        );
        parameters.ageFrom = params.ageFrom;
      }

      if (params.ageTo !== undefined) {
        conditions.push(
          "(pv.min_age_months IS NULL OR pv.min_age_months <= :ageTo)",
        );
        parameters.ageTo = params.ageTo;
      }

      if (params.heightFrom !== undefined) {
        conditions.push(
          "(pv.max_height_cm IS NULL OR pv.max_height_cm >= :heightFrom)",
        );
        parameters.heightFrom = params.heightFrom;
      }

      if (params.heightTo !== undefined) {
        conditions.push(
          "(pv.min_height_cm IS NULL OR pv.min_height_cm <= :heightTo)",
        );
        parameters.heightTo = params.heightTo;
      }

      if (params.priceFrom !== undefined) {
        conditions.push("pv.price_points >= :priceFrom");
        parameters.priceFrom = params.priceFrom;
      }

      if (params.priceTo !== undefined) {
        conditions.push("pv.price_points <= :priceTo");
        parameters.priceTo = params.priceTo;
      }

      query.andWhere(
        `
          EXISTS (
            SELECT 1
            FROM product_variants pv
            WHERE pv.product_id = product.id
            AND ${conditions.join(" AND ")}
          )
        `,
        parameters,
      );
    }

    // Availability filter based on total stock across variants.
    if (params.availability) {
      const stockExpression = `
        COALESCE(
          (
            SELECT SUM(pv.available_qty)
            FROM product_variants pv
            WHERE pv.product_id = product.id
          ),
          0
        )
      `;

      switch (params.availability) {
        case "in":
          query.andWhere(`${stockExpression} > 0`);
          break;

        case "low":
          query.andWhere(
            `${stockExpression} > 0 AND ${stockExpression} <= :lowStock`,
            { lowStock: LOW_STOCK_THRESHOLD },
          );
          break;

        case "out":
          query.andWhere(`${stockExpression} = 0`);
          break;
      }
    }
  }

  private applySorting(
    query: SelectQueryBuilder<ProductEntity>,
    sort?: GetAdminProductsQueryDto["sort"],
  ): void {
    switch (sort) {
      case "date-asc":
        query.orderBy("product.createdAt", "ASC");
        break;

      case "date-desc":
        query.orderBy("product.createdAt", "DESC");
        break;

      case "price-asc":
      case "price-desc":
        query
          .addSelect(
            (subQuery) =>
              subQuery
                .select("MIN(pv.price_points)")
                .from("product_variants", "pv")
                .where("pv.product_id = product.id"),
            "sort_price",
          )
          .orderBy(
            "sort_price",
            sort === "price-asc" ? "ASC" : "DESC",
            "NULLS LAST",
          );
        break;

      case "stock-asc":
      case "stock-desc":
        query
          .addSelect(
            (subQuery) =>
              subQuery
                .select("COALESCE(SUM(pv.available_qty), 0)")
                .from("product_variants", "pv")
                .where("pv.product_id = product.id"),
            "sort_stock",
          )
          .orderBy("sort_stock", sort === "stock-asc" ? "ASC" : "DESC");
        break;

      default:
        query.orderBy("product.createdAt", "DESC");
    }

    // Stable pagination when multiple products have equal sort values.
    query.addOrderBy("product.id", "DESC");
  }

  private async getProductStats(
    filteredQuery: SelectQueryBuilder<ProductEntity>,
  ): Promise<ProductStatsDto> {
    const raw = await filteredQuery
      .clone()
      .select("COUNT(product.id)", "total")
      .addSelect(
        `COUNT(product.id) FILTER (WHERE product.status = :active)`,
        "active",
      )
      .addSelect(
        `COUNT(product.id) FILTER (WHERE product.status = :inactive)`,
        "inactive",
      )
      .addSelect(
        `COUNT(product.id) FILTER (WHERE product.status = :draft)`,
        "draft",
      )
      .addSelect(
        `COUNT(product.id) FILTER (WHERE product.status = :archived)`,
        "archived",
      )
      .addSelect(
        `COUNT(product.id) FILTER (
          WHERE (
            SELECT COALESCE(SUM(pv.available_qty), 0)
            FROM product_variants pv
            WHERE pv.product_id = product.id
          ) > 0
        )`,
        "inStock",
      )
      .addSelect(
        `COUNT(product.id) FILTER (
          WHERE (
            SELECT COALESCE(SUM(pv.available_qty), 0)
            FROM product_variants pv
            WHERE pv.product_id = product.id
          ) BETWEEN 1 AND :lowStock
        )`,
        "lowStock",
      )
      .addSelect(
        `COUNT(product.id) FILTER (
          WHERE (
            SELECT COALESCE(SUM(pv.available_qty), 0)
            FROM product_variants pv
            WHERE pv.product_id = product.id
          ) = 0
        )`,
        "outOfStock",
      )
      .setParameters({
        active: ProductStatus.ACTIVE,
        inactive: ProductStatus.INACTIVE,
        draft: ProductStatus.DRAFT,
        archived: ProductStatus.ARCHIVED,
        lowStock: LOW_STOCK_THRESHOLD,
      })
      .getRawOne<ProductStatsRaw>();

    return {
      total: Number(raw?.total ?? 0),
      active: Number(raw?.active ?? 0),
      inactive: Number(raw?.inactive ?? 0),
      draft: Number(raw?.draft ?? 0),
      archived: Number(raw?.archived ?? 0),
      inStock: Number(raw?.inStock ?? 0),
      lowStock: Number(raw?.lowStock ?? 0),
      outOfStock: Number(raw?.outOfStock ?? 0),
    };
  }

  async createAdminProduct(
    dto: CreateAdminProductDto,
    files: Express.Multer.File[],
    sellerId: string,
  ): Promise<ProductEntity> {
    // 1. Validate images
    if (!files || files.length < 1 || files.length > 5) {
      throw new BadRequestException(
        "Product must have between 1 and 5 images.",
      );
    }

    // 2. Validate variants
    if (!dto.variants || dto.variants.length < 1) {
      throw new BadRequestException("Product must have at least one variant.");
    }

    for (const variant of dto.variants) {
      if (variant.minAgeMonths > variant.maxAgeMonths) {
        throw new BadRequestException(
          "minAgeMonths cannot exceed maxAgeMonths.",
        );
      }

      if (variant.minHeightCm > variant.maxHeightCm) {
        throw new BadRequestException("minHeightCm cannot exceed maxHeightCm.");
      }
    }

    // 3. Determine product status
    const status =
      dto.publicationStatus === "published"
        ? ProductStatus.ACTIVE
        : ProductStatus.DRAFT;

    // 4. Upload images first (outside the DB transaction)
    let uploadedKeys: string[] = [];

    try {
      uploadedKeys = await Promise.all(
        files.map((file) => this.storageService.upload(file, "products")),
      );

      // 5. Persist everything in one transaction
      const productId = await this.dataSource.transaction(async (manager) => {
        const productRepository = manager.getRepository(ProductEntity);
        const variantRepository = manager.getRepository(ProductVariantEntity);
        const imageRepository = manager.getRepository(ProductImageEntity);

        // Create product
        const product = productRepository.create({
          name: dto.name,
          description: dto.description,
          condition: dto.condition,
          status,
          seller: { id: sellerId },
        });

        const savedProduct = await productRepository.save(product);

        // Create variants
        const variants = dto.variants.map((variant) =>
          variantRepository.create({
            sku: this.generateSku(),
            pricePoints: variant.pricePoints,
            availableQty: variant.availableQty,
            minAgeMonths: variant.minAgeMonths,
            maxAgeMonths: variant.maxAgeMonths,
            minHeightCm: variant.minHeightCm,
            maxHeightCm: variant.maxHeightCm,
            product: { id: savedProduct.id },
            size: { id: variant.sizeId },
          }),
        );

        await variantRepository.save(variants);

        // Create images using the uploaded storage keys
        const images = uploadedKeys.map((storageKey, index) =>
          imageRepository.create({
            storageKey,
            sortOrder: index,
            product: { id: savedProduct.id },
          }),
        );

        await imageRepository.save(images);

        return savedProduct.id;
      });

      // 6. Return product with its relations
      const createdProduct = await this.dataSource
        .getRepository(ProductEntity)
        .findOne({
          where: { id: productId },
          relations: {
            seller: true,
            images: true,
            variants: {
              size: true,
            },
          },
        });

      if (!createdProduct) {
        throw new NotFoundException("Created product not found.");
      }

      return createdProduct;
    } catch (error) {
      // Clean up uploaded files if anything failed after upload
      await Promise.all(
        uploadedKeys.map((key) => this.storageService.delete(key)),
      );
      throw error;
    }
  }

  private generateSku(): string {
    return `VAR-${randomUUID().replaceAll("-", "").toUpperCase()}`;
  }

  async updateAdminProduct(
    id: string,
    dto: UpdateAdminProductDto,
    newFiles: Express.Multer.File[] = [],
  ): Promise<ProductEntity> {
    // 1. Load the product with its images and variants
    const product = await this.dataSource.getRepository(ProductEntity).findOne({
      where: { id },
      relations: { images: true, variants: true },
    });

    if (!product) {
      throw new NotFoundException("Product not found.");
    }

    // 2. Resolve retained and removed images
    // إذا لم يُرسل retainedImages نحتفظ بكل الصور الحالية
    const existingImages = product.images ?? [];
    const retainedIds =
      dto.retainedImages ?? existingImages.map((img) => img.id);

    const existingById = new Map(existingImages.map((img) => [img.id, img]));
    const unknownIds = retainedIds.filter((imgId) => !existingById.has(imgId));

    if (unknownIds.length > 0) {
      throw new BadRequestException(
        "retainedImages contains ids that do not belong to this product.",
      );
    }

    const retainedImages = retainedIds.map((imgId) => existingById.get(imgId)!);
    const retainedSet = new Set(retainedIds);
    const removedImages = existingImages.filter(
      (img) => !retainedSet.has(img.id),
    );

    // 3. Validate total image count after update (1 to 5)
    const totalImages = retainedImages.length + newFiles.length;
    if (totalImages < 1 || totalImages > 5) {
      throw new BadRequestException(
        "Product must have between 1 and 5 images after update.",
      );
    }

    // 4. Validate ranges using the incoming values
    if (
      dto.minAge !== undefined &&
      dto.maxAge !== undefined &&
      dto.minAge > dto.maxAge
    ) {
      throw new BadRequestException("minAge cannot exceed maxAge.");
    }

    if (
      dto.minHeight !== undefined &&
      dto.maxHeight !== undefined &&
      dto.minHeight > dto.maxHeight
    ) {
      throw new BadRequestException("minHeight cannot exceed maxHeight.");
    }

    // 5. Upload new images, then persist changes in one transaction
    const uploadedKeys: string[] = [];

    try {
      for (const file of newFiles) {
        uploadedKeys.push(await this.storageService.upload(file, "products"));
      }

      await this.dataSource.transaction(async (manager) => {
        const productRepository = manager.getRepository(ProductEntity);
        const variantRepository = manager.getRepository(ProductVariantEntity);
        const imageRepository = manager.getRepository(ProductImageEntity);

        // Product fields (seller is never changed from the body)
        const productUpdate: Partial<ProductEntity> = {};

        if (dto.name !== undefined) productUpdate.name = dto.name;
        if (dto.description !== undefined)
          productUpdate.description = dto.description;
        if (dto.condition !== undefined) {
          productUpdate.condition =
            dto.condition.toUpperCase() as ProductEntity["condition"];
        }
        if (dto.publicationStatus !== undefined) {
          productUpdate.status =
            dto.publicationStatus === "published"
              ? ProductStatus.ACTIVE
              : ProductStatus.DRAFT;
        }

        if (Object.keys(productUpdate).length > 0) {
          await productRepository.update(id, productUpdate);
        }

        // Variant fields (applied to every variant of this product)
        const variantUpdate: Partial<ProductVariantEntity> = {};

        if (dto.price !== undefined) variantUpdate.pricePoints = dto.price;
        if (dto.stock !== undefined) variantUpdate.availableQty = dto.stock;
        if (dto.minAge !== undefined) variantUpdate.minAgeMonths = dto.minAge;
        if (dto.maxAge !== undefined) variantUpdate.maxAgeMonths = dto.maxAge;
        if (dto.minHeight !== undefined)
          variantUpdate.minHeightCm = dto.minHeight;
        if (dto.maxHeight !== undefined)
          variantUpdate.maxHeightCm = dto.maxHeight;

        if (Object.keys(variantUpdate).length > 0) {
          for (const variant of product.variants ?? []) {
            await variantRepository.update(variant.id, variantUpdate);
          }
        }

        // Remove images that were not retained
        if (removedImages.length > 0) {
          await imageRepository.delete(removedImages.map((img) => img.id));
        }

        // Keep retained images in their new order
        for (let index = 0; index < retainedImages.length; index++) {
          if (retainedImages[index].sortOrder !== index) {
            await imageRepository.update(retainedImages[index].id, {
              sortOrder: index,
            });
          }
        }

        // Insert new images after the retained ones
        const newImageRows = uploadedKeys.map((storageKey, index) =>
          imageRepository.create({
            storageKey,
            sortOrder: retainedImages.length + index,
            product: { id },
          }),
        );

        if (newImageRows.length > 0) {
          await imageRepository.save(newImageRows);
        }
      });
    } catch (error) {
      // Transaction or upload failed: remove the files uploaded in this request
      await Promise.all(
        uploadedKeys.map((key) => this.storageService.delete(key)),
      );
      throw error;
    }

    // 6. Only after a successful commit, delete the removed images from storage
    await Promise.all(
      removedImages.map((img) => this.storageService.delete(img.storageKey)),
    );

    // 7. Return the updated product with its relations
    const updatedProduct = await this.dataSource
      .getRepository(ProductEntity)
      .findOne({
        where: { id },
        relations: {
          seller: true,
          images: true,
          variants: { size: true },
        },
      });

    if (!updatedProduct) {
      throw new NotFoundException("Updated product not found.");
    }

    return updatedProduct;
  }
}
