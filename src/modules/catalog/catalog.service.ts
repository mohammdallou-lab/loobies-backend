import { lockFulfilment } from "../../common/fulfilment-lock.js";
import { minPoints, points } from "../../common/decimal.js";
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
  rows: ProductModelResponseDto[];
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
    const page = params.page ?? 1,
      size = params.size ?? 10;
    const query = this.productRepository.createQueryBuilder("product");
    this.applyFilters(query, params);
    const total = await query.getCount();
    const pageQuery = query.clone();
    this.applySorting(pageQuery, params.sort);
    const pageRows = await pageQuery
      .skip((page - 1) * size)
      .take(size)
      .getMany();
    let rows: ProductModelResponseDto[] = [];
    if (pageRows.length) {
      const loaded = await this.productRepository
        .createQueryBuilder("product")
        .leftJoinAndSelect("product.seller", "seller")
        .leftJoinAndSelect("product.images", "image")
        .leftJoinAndSelect("product.variants", "variant")
        .leftJoinAndSelect("variant.size", "size")
        .where("product.id IN (:...ids)", { ids: pageRows.map((p) => p.id) })
        .getMany();
      const byId = new Map(loaded.map((p) => [p.id, p]));
      rows = pageRows.map((p) => this.toModel(byId.get(p.id)!));
    }
    return {
      rows,
      total,
      page,
      pages: Math.ceil(total / size),
      size,
      ...(options.includeStats
        ? { stats: await this.getProductStats(query) }
        : {}),
    };
  }

  async getAdminProductById(id: string): Promise<ProductModelResponseDto> {
    const product = await this.productRepository
      .createQueryBuilder("product")
      .leftJoinAndSelect("product.seller", "seller")
      .leftJoinAndSelect("product.images", "image")
      .leftJoinAndSelect("product.variants", "variant")
      .leftJoinAndSelect("variant.size", "size")
      .where("product.id = :id", { id })
      .orderBy("image.sortOrder", "ASC")
      .getOne();

    if (!product) {
      throw new NotFoundException("Product not found.");
    }

    if (!product) {
      throw new NotFoundException("Product not found.");
    }

    return this.toModel(product);
  }
  private toModel(product: ProductEntity): ProductModelResponseDto {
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

      price: minPoints(prices),

      stock: totalStock,
      availableStock: totalStock,

      minAge: getMin(variants.map((variant) => variant.minAgeMonths)),

      maxAge: getMax(variants.map((variant) => variant.maxAgeMonths)),

      minHeight: getMin(variants.map((variant) => variant.minHeightCm)),

      maxHeight: getMax(variants.map((variant) => variant.maxHeightCm)),

      status: product.status,

      variants: (product.variants ?? []).map((v) => ({
        id: v.id,
        sizeId: v.size?.id,
        pricePoints: v.pricePoints,
        availableQty: v.availableQty,
      })),
      imageDetails: (product.images ?? []).map((image) => ({
        id: image.id,
        storageKey: image.storageKey,
        sortOrder: image.sortOrder,
      })),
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
    const page = this.productRepository.createQueryBuilder("product");
    this.applyFilters(page, params);
    this.applySorting(page, params.sort);
    const selected = await page.take(501).getMany();
    if (selected.length > 500)
      throw new BadRequestException(
        "Narrow the export filters to at most 500 products",
      );
    const loaded = selected.length
      ? await this.productRepository
          .createQueryBuilder("product")
          .leftJoinAndSelect("product.seller", "seller")
          .leftJoinAndSelect("product.images", "image")
          .leftJoinAndSelect("product.variants", "variant")
          .leftJoinAndSelect("variant.size", "size")
          .where("product.id IN (:...ids)", {
            ids: selected.map((product) => product.id),
          })
          .getMany()
      : [];
    const byId = new Map(loaded.map((product) => [product.id, product]));
    const products = selected.map((product) => byId.get(product.id)!);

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
    let text = "";
    if (typeof value === "string") text = value;
    else if (
      typeof value === "number" ||
      typeof value === "boolean" ||
      typeof value === "bigint"
    )
      text = value.toString();
    else if (value != null)
      throw new BadRequestException("CSV cells must contain scalar values");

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

    await this.dataSource.transaction(async (manager) => {
      await lockFulfilment(manager);
      const result = await manager
        .getRepository(ProductEntity)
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
        const productExists = await manager
          .getRepository(ProductEntity)
          .existsBy({ id });

        if (!productExists) {
          throw new NotFoundException(`Product with ID ${id} not found.`);
        }

        throw new ConflictException(
          `Cannot perform "${action}" on a product with its current status.`,
        );
      }
    });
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
      const parameters: Record<string, number | string> = {};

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
  ): Promise<ProductModelResponseDto> {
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

    const sizeIds = [...new Set(dto.variants.map((variant) => variant.sizeId))];
    const sizes = await this.dataSource.query(
      `SELECT id FROM sizes WHERE id=ANY($1::uuid[]) AND is_active`,
      [sizeIds],
    );
    if (sizes.length !== sizeIds.length)
      throw new BadRequestException("Choose existing active sizes");
    if (!dto.name.trim() || !dto.description.trim())
      throw new BadRequestException("Name and description cannot be blank");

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
    const uploadedKeys: string[] = [];
    let committed = false;

    try {
      for (const file of files)
        uploadedKeys.push(await this.storageService.upload(file, "products"));

      // 5. Persist everything in one transaction
      const productId = await this.dataSource.transaction(async (manager) => {
        await lockFulfilment(manager);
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
            pricePoints: points(variant.pricePoints),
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

      committed = true;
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

      return this.toModel(createdProduct);
    } catch (error) {
      // Clean up uploaded files if anything failed after upload
      if (!committed)
        await Promise.allSettled(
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
  ): Promise<ProductModelResponseDto> {
    const uploadedKeys: string[] = [],
      removedKeys: string[] = [];
    try {
      for (const file of newFiles)
        uploadedKeys.push(await this.storageService.upload(file, "products"));
      await this.dataSource.transaction(async (manager) => {
        await lockFulfilment(manager);
        const products = manager.getRepository(ProductEntity),
          images = manager.getRepository(ProductImageEntity),
          variants = manager.getRepository(ProductVariantEntity);
        const product = await products.findOne({
          where: { id },
          lock: { mode: "pessimistic_write" },
        });
        if (!product) throw new NotFoundException("Product not found");
        const existingImages = await images.find({
          where: { product: { id } },
          order: { sortOrder: "ASC", id: "ASC" },
        });
        const existingVariants = await variants.find({
          where: { product: { id } },
        });
        const retainedIds =
          dto.retainedImages ?? existingImages.map((image) => image.id);
        if (new Set(retainedIds).size !== retainedIds.length)
          throw new BadRequestException("Duplicate retained image");
        const byId = new Map(existingImages.map((image) => [image.id, image]));
        if (retainedIds.some((image) => !byId.has(image)))
          throw new BadRequestException(
            "Image does not belong to this product",
          );
        if (
          retainedIds.length + uploadedKeys.length < 1 ||
          retainedIds.length + uploadedKeys.length > 5
        )
          throw new BadRequestException("Keep between one and five images");
        if (dto.name !== undefined && !dto.name.trim())
          throw new BadRequestException("Name cannot be empty");
        for (const v of existingVariants) {
          const minAge = dto.minAge ?? v.minAgeMonths,
            maxAge = dto.maxAge ?? v.maxAgeMonths,
            minHeight = dto.minHeight ?? v.minHeightCm,
            maxHeight = dto.maxHeight ?? v.maxHeightCm;
          if (
            (minAge !== null && maxAge !== null && minAge > maxAge) ||
            (minHeight !== null && maxHeight !== null && minHeight > maxHeight)
          )
            throw new BadRequestException("Invalid merged variant range");
        }
        if (dto.stock !== undefined) {
          const [tracked] = await manager.query(
            `SELECT 1 FROM garment_units WHERE product_variant_id=ANY($1::uuid[]) LIMIT 1`,
            [existingVariants.map((v) => v.id)],
          );
          if (tracked)
            throw new ConflictException(
              "Manage tracked stock through physical units and care, rather than overriding its quantity",
            );
        }
        const changes: Partial<ProductEntity> = {};
        if (dto.name !== undefined) changes.name = dto.name.trim();
        if (dto.description !== undefined)
          changes.description = dto.description;
        if (dto.condition !== undefined)
          changes.condition =
            dto.condition.toUpperCase() as ProductEntity["condition"];
        if (dto.publicationStatus !== undefined)
          changes.status =
            dto.publicationStatus === "published"
              ? ProductStatus.ACTIVE
              : ProductStatus.DRAFT;
        if (Object.keys(changes).length) await products.update(id, changes);
        const variantChanges: Partial<ProductVariantEntity> = {};
        if (dto.price !== undefined)
          variantChanges.pricePoints = points(dto.price);
        if (dto.stock !== undefined) variantChanges.availableQty = dto.stock;
        if (dto.minAge !== undefined) variantChanges.minAgeMonths = dto.minAge;
        if (dto.maxAge !== undefined) variantChanges.maxAgeMonths = dto.maxAge;
        if (dto.minHeight !== undefined)
          variantChanges.minHeightCm = dto.minHeight;
        if (dto.maxHeight !== undefined)
          variantChanges.maxHeightCm = dto.maxHeight;
        if (Object.keys(variantChanges).length)
          for (const variant of existingVariants)
            await variants.update(variant.id, variantChanges);
        const removed = existingImages.filter(
          (image) => !retainedIds.includes(image.id),
        );
        removedKeys.push(...removed.map((image) => image.storageKey));
        if (removed.length)
          await images.delete(removed.map((image) => image.id));
        // Move retained sort positions out of the target range before reordering.
        for (let i = 0; i < retainedIds.length; i++)
          await images.update(retainedIds[i], { sortOrder: 1000 + i });
        for (let i = 0; i < retainedIds.length; i++)
          await images.update(retainedIds[i], { sortOrder: i });
        if (uploadedKeys.length)
          await images.save(
            uploadedKeys.map((storageKey, index) =>
              images.create({
                storageKey,
                sortOrder: retainedIds.length + index,
                product: { id },
              }),
            ),
          );
      });
    } catch (error) {
      await Promise.allSettled(
        uploadedKeys.map((key) => this.storageService.delete(key)),
      );
      throw error;
    }
    const cleanup = await Promise.allSettled(
      removedKeys
        .filter((key) => key.startsWith("products/"))
        .map((key) => this.storageService.delete(key)),
    );
    if (cleanup.some((result) => result.status === "rejected"))
      new Logger(CatalogAdminService.name).warn(
        "Obsolete image cleanup needs a retry",
      );
    return this.getAdminProductById(id);
  }
}
