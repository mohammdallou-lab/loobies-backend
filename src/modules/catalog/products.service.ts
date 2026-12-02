import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";

import { InjectRepository } from "@nestjs/typeorm";
import { ConfigService } from "@nestjs/config";

import { DataSource, In } from "typeorm";
import type { EntityManager, Repository, SelectQueryBuilder } from "typeorm";

import { randomUUID } from "node:crypto";

import { ProductEntity } from "./entities/product.entity.js";
import { ProductVariantEntity } from "./entities/product-variant.entity.js";
import { ProductImageEntity } from "./entities/product-image.entity.js";

import type { AdminProductQueryDto } from "./dto/admin-product-query.dto.js";
import type { CreateAdminProductDto } from "./dto/create-admin-product.dto.js";
import type { CreateAdminProductVariantDto } from "./dto/create-admin-product-variant.dto.js";

import { ProductStatus } from "./enum/productStatus.enum.js";

import { PRODUCT_IMAGE_STORAGE } from "../../common/interface/storage/product-image-storage.port.js";
import type {
  ProductImageStoragePort,
  UploadedProductImage,
} from "../../common/interface/storage/product-image-storage.port.js";

import { UserRole } from "../users/enums/user-role.js";
import { UserStatus } from "../users/enums/user-status.js";

import { SizeEntity } from "../sizes/entities/size.entity.js";
import { UserEntity } from "../users/entities/user.entity.js";

const LOW_STOCK_THRESHOLD = 5;
const DEFAULT_PAGE = 1;
const DEFAULT_SIZE = 20;
const MAX_PAGE_SIZE = 100;

type Availability = "in" | "low" | "out";

type ProductSort =
  | "date-asc"
  | "date-desc"
  | "price-asc"
  | "price-desc"
  | "stock-asc"
  | "stock-desc";

export interface ProductStats {
  total: number;
  active: number;
  draft: number;
  inactive: number;
  archived: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
}
export interface AdminProductsResult {
  rows: ProductEntity[];
  total: number;
  page: number;
  pages: number;
  size: number;
  stats?: ProductStats;
}

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);
  constructor(
    @InjectRepository(ProductEntity)
    private readonly productRepository: Repository<ProductEntity>,

    @InjectRepository(ProductVariantEntity)
    private readonly variantRepository: Repository<ProductVariantEntity>,

    private readonly dataSource: DataSource,

    private readonly configService: ConfigService,

    @Inject(PRODUCT_IMAGE_STORAGE)
    private readonly imageStorage: ProductImageStoragePort,
  ) {}

  async createAdminProduct(
    dto: CreateAdminProductDto,
    files: readonly UploadedProductImage[],
    sellerId: string,
  ): Promise<AdminCreatedProductResult> {
    this.validateProductVariants(dto.variants);

    const sizeIds = dto.variants.map((variant) => variant.sizeId);

    // Validate references before uploading external files.
    await this.loadCreationReferences(
      this.dataSource.manager,
      sellerId,
      sizeIds,
    );

    const storageKeys = await this.imageStorage.storeProductImages(files);

    try {
      return this.dataSource.transaction(async (manager) => {
        // Repeat reference checks inside the transaction.
        // This prevents relying on potentially stale preflight results.
        const { seller, sizesById } = await this.loadCreationReferences(
          manager,
          sellerId,
          sizeIds,
        );

        const productRepository = manager.getRepository(ProductEntity);

        const product = productRepository.create({
          name: dto.name.trim(),
          description: dto.description.trim(),
          condition: dto.condition,
          status: this.resolveInitialProductStatus(dto.publicationStatus),
          seller,
        });

        const savedProduct = await productRepository.save(product);

        const variantRepository = manager.getRepository(ProductVariantEntity);

        const variants = dto.variants.map((input) => {
          const size = sizesById.get(input.sizeId);

          if (!size) {
            throw new BadRequestException(
              `Invalid or inactive size: ${input.sizeId}`,
            );
          }

          return variantRepository.create({
            sku: `SKU-${randomUUID()}`,
            pricePoints: input.price,
            availableQty: input.stock,

            minAgeMonths: input.minAge,
            maxAgeMonths: input.maxAge,

            minHeightCm: input.minHeight,
            maxHeightCm: input.maxHeight,

            product: savedProduct,
            size,
          });
        });

        const savedVariants = await variantRepository.save(variants);

        const imageRepository = manager.getRepository(ProductImageEntity);

        const images = storageKeys.map((storageKey, index) =>
          imageRepository.create({
            storageKey,
            sortOrder: index,
            product: savedProduct,
          }),
        );

        const savedImages = await imageRepository.save(images);

        return {
          id: savedProduct.id,
          sellerId: seller.id,
          sellerName: seller.name,
          name: savedProduct.name,
          description: savedProduct.description,
          condition: savedProduct.condition,
          status: savedProduct.status,
          createdAt: savedProduct.createdAt,

          images: savedImages.map((image) => ({
            id: image.id,
            storageKey: image.storageKey,
            sortOrder: image.sortOrder,
          })),

          variants: savedVariants.map((variant) => {
            const size = sizesById.get(variant.size.id);

            if (!size) {
              throw new Error("Created variant is missing its size relation.");
            }

            return {
              id: variant.id,
              sizeId: size.id,
              sku: variant.sku,
              pricePoints: variant.pricePoints,
              availableQty: variant.availableQty,

              minAgeMonths: variant.minAgeMonths,
              maxAgeMonths: variant.maxAgeMonths,

              minHeightCm: variant.minHeightCm,
              maxHeightCm: variant.maxHeightCm,

              size: {
                id: size.id,
                code: size.code,
                label: size.label,
              },
            };
          }),
        };
      });
    } catch (error) {
      // Database rollback cannot roll back filesystem writes.
      // Compensate by deleting the images uploaded before the transaction.
      try {
        await this.imageStorage.deleteProductImages(storageKeys);
      } catch (cleanupError) {
        this.logger.error(
          "Product creation failed and image cleanup was incomplete.",
          cleanupError,
        );
      }

      throw error;
    }
  }
  async getAdminProducts(
    params: AdminProductQueryDto,
  ): Promise<AdminProductsResult> {
    const page = Math.max(1, Number(params.page ?? DEFAULT_PAGE));
    const size = Math.min(
      MAX_PAGE_SIZE,
      Math.max(1, Number(params.size ?? DEFAULT_SIZE)),
    );

    const baseQuery = this.productRepository
      .createQueryBuilder("product")
      .leftJoin("product.seller", "seller");

    this.applyFilters(baseQuery, params);

    const stats = await this.getProductStats(baseQuery.clone());

    const total = stats.total;

    this.applySorting(baseQuery, params.sort ?? "date-desc");

    const rows = await baseQuery
      .skip((page - 1) * size)
      .take(size)
      .getMany();

    // Load images only for products in the current page.
    if (rows.length > 0) {
      const productIds = rows.map((product) => product.id);

      const images = await this.productRepository.manager
        .getRepository(ProductImageEntity)
        .createQueryBuilder("image")
        .innerJoin("image.product", "product")
        .addSelect("product.id")
        .where("product.id IN (:...productIds)", { productIds })
        .orderBy("image.sortOrder", "ASC")
        .addOrderBy("image.id", "ASC")
        .getMany();

      const imagesByProductId = new Map<string, ProductImageEntity[]>();

      for (const image of images) {
        const productId = image.product.id;
        const productImages = imagesByProductId.get(productId) ?? [];

        productImages.push(image);
        imagesByProductId.set(productId, productImages);
      }

      for (const product of rows) {
        product.images = imagesByProductId.get(product.id) ?? [];
      }
    }

    return {
      rows,
      total,
      page,
      pages: Math.ceil(total / size),
      size,
      stats,
    };
  }
  private applyFilters(
    query: SelectQueryBuilder<ProductEntity>,
    params: AdminProductQueryDto,
  ): void {
    if (params.q) {
      query.andWhere(
        `(
          product.name ILIKE :search
          OR CAST(product.id AS TEXT) ILIKE :search
        )`,
        { search: `%${params.q}%` },
      );
    }

    if (params.sellerId) {
      query.andWhere("seller.id = :sellerId", {
        sellerId: params.sellerId,
      });
    }

    if (params.condition) {
      query.andWhere("product.condition = :condition", {
        condition: params.condition.toUpperCase(),
      });
    }

    if (params.status) {
      query.andWhere("product.status = :status", {
        status: params.status,
      });
    }

    if (params.dateFrom) {
      query.andWhere("product.createdAt >= :dateFrom", {
        dateFrom: params.dateFrom,
      });
    }

    if (params.dateTo) {
      query.andWhere("product.createdAt < :dateToExclusive", {
        dateToExclusive: this.getNextDay(params.dateTo),
      });
    }

    this.applyVariantFilters(query, params);
    this.applyAvailabilityFilter(query, params.availability);
  }
  private validateProductVariants(
    variants: readonly CreateAdminProductVariantDto[],
  ): void {
    if (variants.length === 0) {
      throw new BadRequestException(
        "At least one product variant is required.",
      );
    }

    const uniqueSizeIds = new Set(variants.map((variant) => variant.sizeId));

    if (uniqueSizeIds.size !== variants.length) {
      throw new BadRequestException(
        "Each product variant must have a unique size.",
      );
    }

    for (const variant of variants) {
      if (variant.minAge > variant.maxAge) {
        throw new BadRequestException("minAge cannot exceed maxAge.");
      }

      if (variant.minHeight > variant.maxHeight) {
        throw new BadRequestException("minHeight cannot exceed maxHeight.");
      }
    }
  }

  private async loadCreationReferences(
    manager: EntityManager,
    sellerId: string,
    sizeIds: readonly string[],
  ): Promise<{
    seller: UserEntity;
    sizesById: Map<string, SizeEntity>;
  }> {
    const userRepository = manager.getRepository(UserEntity);

    const sizeRepository = manager.getRepository(SizeEntity);

    const [seller, sizes] = await Promise.all([
      userRepository.findOne({
        where: { id: sellerId },
      }),

      sizeRepository.find({
        where: {
          id: In([...sizeIds]),
          isActive: true,
        },
      }),
    ]);

    if (!seller) {
      throw new NotFoundException(
        "The authenticated admin account was not found.",
      );
    }

    if (seller.role !== UserRole.ADMIN || seller.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException("An active admin account is required.");
    }

    if (sizes.length !== sizeIds.length) {
      throw new BadRequestException(
        "One or more sizes do not exist or are inactive.",
      );
    }

    return {
      seller,
      sizesById: new Map(sizes.map((size) => [size.id, size])),
    };
  }

  private resolveInitialProductStatus(
    publicationStatus?: "published" | "unpublished",
  ): ProductStatus {
    if (publicationStatus !== "published") {
      return ProductStatus.DRAFT;
    }

    const approvalRequired = this.configService.get<boolean>(
      "MARKETPLACE_APPROVAL_REQUIRED",
      true,
    );

    return approvalRequired ? ProductStatus.DRAFT : ProductStatus.ACTIVE;
  }
  private applyVariantFilters(
    query: SelectQueryBuilder<ProductEntity>,
    params: AdminProductQueryDto,
  ): void {
    const hasVariantFilters =
      params.ageFrom !== undefined ||
      params.ageTo !== undefined ||
      params.heightFrom !== undefined ||
      params.heightTo !== undefined ||
      params.priceFrom !== undefined ||
      params.priceTo !== undefined;

    if (!hasVariantFilters) return;

    query.andWhere((qb) => {
      const subQuery = qb
        .subQuery()
        .select("1")
        .from(ProductVariantEntity, "variant")
        .where("variant.product_id = product.id");

      if (params.ageFrom !== undefined) {
        subQuery.andWhere(
          "(variant.max_age_months IS NULL OR variant.max_age_months >= :ageFrom)",
          { ageFrom: Number(params.ageFrom) },
        );
      }

      if (params.ageTo !== undefined) {
        subQuery.andWhere(
          "(variant.min_age_months IS NULL OR variant.min_age_months <= :ageTo)",
          { ageTo: Number(params.ageTo) },
        );
      }

      if (params.heightFrom !== undefined) {
        subQuery.andWhere(
          "(variant.max_height_cm IS NULL OR variant.max_height_cm >= :heightFrom)",
          { heightFrom: Number(params.heightFrom) },
        );
      }

      if (params.heightTo !== undefined) {
        subQuery.andWhere(
          "(variant.min_height_cm IS NULL OR variant.min_height_cm <= :heightTo)",
          { heightTo: Number(params.heightTo) },
        );
      }

      if (params.priceFrom !== undefined) {
        subQuery.andWhere("variant.price_points >= :priceFrom", {
          priceFrom: Number(params.priceFrom),
        });
      }

      if (params.priceTo !== undefined) {
        subQuery.andWhere("variant.price_points <= :priceTo", {
          priceTo: Number(params.priceTo),
        });
      }

      return `EXISTS ${subQuery.getQuery()}`;
    });
  }

  private applyAvailabilityFilter(
    query: SelectQueryBuilder<ProductEntity>,
    availability?: Availability,
  ): void {
    if (!availability) return;

    const stockSubQuery = query
      .subQuery()
      .select("COALESCE(SUM(stockVariant.available_qty), 0)")
      .from(ProductVariantEntity, "stockVariant")
      .where("stockVariant.product_id = product.id")
      .getQuery();

    switch (availability) {
      case "in":
        query.andWhere(`${stockSubQuery} > :lowStockThreshold`, {
          lowStockThreshold: LOW_STOCK_THRESHOLD,
        });
        break;

      case "low":
        query.andWhere(`${stockSubQuery} BETWEEN 1 AND :lowStockThreshold`, {
          lowStockThreshold: LOW_STOCK_THRESHOLD,
        });
        break;

      case "out":
        query.andWhere(`${stockSubQuery} = 0`);
        break;
    }
  }

  private async getProductStats(
    query: SelectQueryBuilder<ProductEntity>,
  ): Promise<ProductStats> {
    const stockSubQuery = query
      .subQuery()
      .select("COALESCE(SUM(statsVariant.available_qty), 0)")
      .from(ProductVariantEntity, "statsVariant")
      .where("statsVariant.product_id = product.id")
      .getQuery();

    const result = await query
      .select("COUNT(*)", "total")
      .addSelect(
        `COUNT(*) FILTER (WHERE product.status = :activeStatus)`,
        "active",
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE product.status = :draftStatus)`,
        "draft",
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE product.status = :inactiveStatus)`,
        "inactive",
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE product.status = :archivedStatus)`,
        "archived",
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE ${stockSubQuery} > :threshold)`,
        "inStock",
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE ${stockSubQuery} BETWEEN 1 AND :threshold)`,
        "lowStock",
      )
      .addSelect(`COUNT(*) FILTER (WHERE ${stockSubQuery} = 0)`, "outOfStock")
      .setParameters({
        activeStatus: ProductStatus.ACTIVE,
        draftStatus: ProductStatus.DRAFT,
        inactiveStatus: ProductStatus.INACTIVE,
        archivedStatus: ProductStatus.ARCHIVED,
        threshold: LOW_STOCK_THRESHOLD,
      })
      .getRawOne<Record<string, string>>();

    return {
      total: Number(result?.total ?? 0),
      active: Number(result?.active ?? 0),
      draft: Number(result?.draft ?? 0),
      inactive: Number(result?.inactive ?? 0),
      archived: Number(result?.archived ?? 0),
      inStock: Number(result?.inStock ?? 0),
      lowStock: Number(result?.lowStock ?? 0),
      outOfStock: Number(result?.outOfStock ?? 0),
    };
  }

  private applySorting(
    query: SelectQueryBuilder<ProductEntity>,
    sort: ProductSort,
  ): void {
    switch (sort) {
      case "date-asc":
        query.orderBy("product.createdAt", "ASC");
        break;

      case "date-desc":
        query.orderBy("product.createdAt", "DESC");
        break;

      case "price-asc":
        query
          .addSelect(
            (qb) =>
              qb
                .select("MIN(sortVariant.price_points)")
                .from(ProductVariantEntity, "sortVariant")
                .where("sortVariant.product_id = product.id"),
            "sort_price",
          )
          .orderBy("sort_price", "ASC", "NULLS LAST");
        break;

      case "price-desc":
        query
          .addSelect(
            (qb) =>
              qb
                .select("MAX(sortVariant.price_points)")
                .from(ProductVariantEntity, "sortVariant")
                .where("sortVariant.product_id = product.id"),
            "sort_price",
          )
          .orderBy("sort_price", "DESC", "NULLS LAST");
        break;

      case "stock-asc":
        query
          .addSelect(
            (qb) =>
              qb
                .select("COALESCE(SUM(sortVariant.available_qty), 0)")
                .from(ProductVariantEntity, "sortVariant")
                .where("sortVariant.product_id = product.id"),
            "sort_stock",
          )
          .orderBy("sort_stock", "ASC");
        break;

      case "stock-desc":
        query
          .addSelect(
            (qb) =>
              qb
                .select("COALESCE(SUM(sortVariant.available_qty), 0)")
                .from(ProductVariantEntity, "sortVariant")
                .where("sortVariant.product_id = product.id"),
            "sort_stock",
          )
          .orderBy("sort_stock", "DESC");
        break;
    }

    query.addOrderBy("product.id", "ASC");
  }

  private getNextDay(date: string): string {
    const nextDay = new Date(`${date}T00:00:00.000Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    return nextDay.toISOString();
  }
}

export interface AdminCreatedProductResult {
  id: string;
  sellerId: string;
  sellerName: string;
  name: string;
  description: string | null;
  condition: ProductEntity["condition"];
  status: ProductEntity["status"];
  createdAt: Date;

  images: Array<{
    id: string;
    storageKey: string;
    sortOrder: number;
  }>;

  variants: Array<{
    id: string;
    sizeId: string;
    sku: string;
    pricePoints: number;
    availableQty: number;
    minAgeMonths: number | null;
    maxAgeMonths: number | null;
    minHeightCm: number | null;
    maxHeightCm: number | null;

    size: {
      id: string;
      code: string;
      label: string;
    };
  }>;
}
