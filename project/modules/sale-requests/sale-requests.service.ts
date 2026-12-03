import { UserService } from "../users/Repo/user.service.js";
import { points, comparePoints } from "../../common/decimal.js";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";

import { DataSource, ILike } from "typeorm";
import type { EntityManager } from "typeorm";
import { updateReturning } from "../../common/update-returning.js";
import type {
  AcceptSalePriceDto,
  PrepareSaleRequestDto,
} from "./dto/accept-sale-price.dto.js";
import type { UserEntity } from "../users/entities/user.entity.js";
import { SaleRequestEntity } from "./entities/sale-request.entity.js";
import { SaleRequestImageEntity } from "./entities/sale-request-image.entity.js";
import { SaleRequestStatus } from "./enums/sale-request-status.enum.js";
import { SaleRequestCondition } from "./enums/sale-request-condition.enum.js";
import { CreateSaleRequestDto } from "./dto/create-sale-request.dto.js";
import { StorageService } from "../../common/services/Storage Service.js";
import { AdminSaleRequestsQueryDto } from "./dto/admin-sale-requests-query.dto.js";
import { UpdateAdminSaleRequestDto } from "./dto/update-admin-sale-request.dto.js";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE,
  MAX_IMAGES,
} from "../../common/Const/PRODUCT_LOW_STOCK_THRESHOLD.js";
import { ApproveSaleRequestDto } from "./dto/approve-sale-request.dto.js";
import { RejectSaleRequestDto } from "./dto/reject-sale-request.dto.js";
import { SubmitSaleDeliveryDto } from "./dto/submit-sale-delivery.dto.js";
import { WalletsService } from "../wallets/wallets.service.js";
import { CatalogStockService } from "../catalog/catalog-stock.service.js";
import type { PublishSaleRequestDto } from "./dto/receive-sale-request.dto.js";

@Injectable()
export class SaleRequestsService {
  private readonly logger = new Logger(SaleRequestsService.name);

  constructor(
    private readonly users: UserService,
    private readonly wallets: WalletsService,
    private readonly stock: CatalogStockService,
    private readonly dataSource: DataSource,
    private readonly storageService: StorageService,
  ) {}
  async image(id: string, image: string, user: string, admin: boolean) {
    const [row] = await this.dataSource.query(
      `SELECT i.storage_key FROM sale_request_images i JOIN sale_requests s ON s.id=i.sale_request_id WHERE i.id=$1 AND s.id=$2 AND s."deletedAt" IS NULL AND ($3::boolean OR s.seller_id=$4)`,
      [image, id, admin, user],
    );
    if (!row) throw new NotFoundException("Image not found");
    return this.storageService.read(row.storage_key);
  }

  async imageForDeliveryTask(task: string, image: string, worker: string) {
    const [row] = await this.dataSource.query(
      `SELECT i.storage_key FROM sale_request_images i
       JOIN sale_requests s ON s.id=i.sale_request_id
       JOIN delivery_tasks t ON t.sale_request_id=s.id
       WHERE i.id=$1 AND t.id=$2 AND t.worker_id=$3 AND s."deletedAt" IS NULL
       AND t.status IN ('pending','in_progress')`,
      [image, task, worker],
    );
    if (!row) throw new NotFoundException("Image not found");
    return this.storageService.read(row.storage_key);
  }

  async receiveIn(
    m: EntityManager,
    id: string,
    actor: string,
    finalPoints: string,
  ) {
    const amount = points(finalPoints);
    const [sale] = await m.query(
      `SELECT * FROM sale_requests WHERE id=$1 AND "deletedAt" IS NULL FOR UPDATE`,
      [id],
    );
    if (!sale) throw new NotFoundException("Sale request not found");
    if (sale.final_points !== null) {
      if (comparePoints(sale.final_points, amount) !== 0)
        throw new ConflictException("Reward has already been fixed");
      return { id, status: "RECEIVED", finalPoints: sale.final_points };
    }
    if (sale.status !== "PICKUP_ASSIGNED")
      throw new ConflictException(
        "The owner must accept the estimate and hand over the item first",
      );
    if (
      comparePoints(amount, sale.estimate_min_points) < 0 ||
      comparePoints(amount, sale.estimate_max_points) > 0
    )
      throw new BadRequestException(
        "Final reward must be inside the accepted estimate",
      );
    await m.query(
      `UPDATE sale_requests SET status='RECEIVED',final_points=$2,received_at=now(),reviewed_by=$3,"updatedAt"=now() WHERE id=$1`,
      [id, amount, actor],
    );
    await this.wallets.change(
      m,
      sale.seller_id,
      "sale_request_id",
      id,
      amount,
      true,
    );
    return { id, status: "RECEIVED", finalPoints: amount };
  }

  async prepare(id: string, status: PrepareSaleRequestDto["status"]) {
    const previous = {
      IN_WAREHOUSE: "RECEIVED",
      WASHING: "IN_WAREHOUSE",
      PHOTOGRAPHED: "WASHING",
    };
    return this.dataSource.transaction(async (manager) => {
      const [sale] = await manager.query(
        'SELECT status FROM sale_requests WHERE id=$1 AND "deletedAt" IS NULL FOR UPDATE',
        [id],
      );
      if (!sale) throw new NotFoundException("Sale request not found");
      if (sale.status === status) return { id, status };
      if (sale.status !== previous[status])
        throw new ConflictException("Unsupported sale preparation transition");
      await manager.query(
        'UPDATE sale_requests SET status=$2,"updatedAt"=now() WHERE id=$1',
        [id, status],
      );
      return { id, status };
    });
  }
  async publish(id: string, actor: string, d: PublishSaleRequestDto) {
    const price = points(d.pricePoints);
    return this.dataSource.transaction(async (m) => {
      const [sale] = await m.query(
        `SELECT * FROM sale_requests WHERE id=$1 AND "deletedAt" IS NULL FOR UPDATE`,
        [id],
      );
      if (!sale) throw new NotFoundException("Sale request not found");
      if (sale.status === "PUBLISHED") {
        if (comparePoints(sale.price_points, price) !== 0)
          throw new ConflictException(
            "Item has already been published with another price",
          );
        return {
          id,
          productId: sale.published_product_id,
          status: "PUBLISHED",
        };
      }
      const [delivery] = await m.query(
        "SELECT id FROM delivery_tasks WHERE sale_request_id=$1",
        [id],
      );
      if (
        sale.status !== "PHOTOGRAPHED" &&
        !(sale.status === "RECEIVED" && !delivery)
      )
        throw new ConflictException(
          "Receive and inspect the item before preparing it for publication",
        );
      const product = await this.stock.publishReceived(
        m,
        actor,
        sale,
        d.sizeId,
        price,
      );
      await m.query(
        `UPDATE sale_requests SET status='PUBLISHED',price_points=$2,published_product_id=$3,"updatedAt"=now() WHERE id=$1`,
        [id, price, product],
      );
      return { id, productId: product, status: "PUBLISHED" };
    });
  }

  async create(
    sellerId: string,
    dto: CreateSaleRequestDto,
    files: Express.Multer.File[],
  ): Promise<SaleRequestEntity> {
    // 1. Validate request data.
    this.validateInput(dto, files);

    // 2. Verify seller exists and is active.
    await this.validateSeller(sellerId);

    // 3. Upload images before opening the DB transaction.
    const uploadedKeys: string[] = [];

    try {
      for (const file of files) {
        const storageKey = await this.storageService.upload(
          file,
          "sale-requests",
        );

        uploadedKeys.push(storageKey);
      }
    } catch (error) {
      await this.cleanupUploadedImages(uploadedKeys);
      throw error;
    }

    try {
      // 4. Persist sale request and images atomically.
      const createdRequest = await this.dataSource.transaction(
        async (manager) => {
          const requestRepository = manager.getRepository(SaleRequestEntity);

          const imageRepository = manager.getRepository(SaleRequestImageEntity);

          // Create sale request.
          const saleRequest = requestRepository.create({
            name: dto.name.trim(),

            description: dto.description?.trim() || null,

            condition:
              dto.condition === "new"
                ? SaleRequestCondition.NEW
                : SaleRequestCondition.USED,

            stock: dto.stock,

            minAgeMonths: dto.minAge,
            maxAgeMonths: dto.maxAge,

            minHeightCm: dto.minHeight,
            maxHeightCm: dto.maxHeight,

            // These values are controlled by admin evaluation.
            pricePoints: null,
            finalPoints: null,

            // Customer cannot control the initial status.
            status: SaleRequestStatus.PENDING_REVIEW,

            // Seller identity comes from authenticated user.
            seller: { id: sellerId } as UserEntity,
          });

          const savedRequest = await requestRepository.save(saleRequest);

          // Create sale request images.
          const images = uploadedKeys.map((storageKey, index) =>
            imageRepository.create({
              storageKey,
              sortOrder: index,
              saleRequest: { id: savedRequest.id } as SaleRequestEntity,
            }),
          );

          await imageRepository.save(images);

          // Load the complete response before transaction commits.
          const result = await requestRepository.findOne({
            where: {
              id: savedRequest.id,
            },
            relations: {
              seller: true,
              images: true,
            },
            order: {
              images: {
                sortOrder: "ASC",
              },
            },
          });

          if (!result) {
            throw new NotFoundException(
              "Created sale request could not be retrieved.",
            );
          }

          return result;
        },
      );

      // 5. Transaction committed successfully.
      return createdRequest;
    } catch (error) {
      // 6. Database transaction failed.
      // Remove uploaded files to prevent orphaned storage objects.
      await this.cleanupUploadedImages(uploadedKeys);

      throw error;
    }
  }

  // --------------------------------------------------
  // Validation
  // --------------------------------------------------

  private validateInput(
    dto: CreateSaleRequestDto,
    files: Express.Multer.File[],
  ): void {
    // Validate name.
    if (!dto.name?.trim()) {
      throw new BadRequestException("Sale request name is required.");
    }

    // Validate stock.
    if (!Number.isInteger(dto.stock) || dto.stock <= 0) {
      throw new BadRequestException("Stock must be a positive integer.");
    }

    // Validate age range.
    if (
      !Number.isInteger(dto.minAge) ||
      !Number.isInteger(dto.maxAge) ||
      dto.minAge < 0 ||
      dto.maxAge < dto.minAge
    ) {
      throw new BadRequestException("Invalid age range.");
    }

    // Validate height range.
    if (
      !Number.isInteger(dto.minHeight) ||
      !Number.isInteger(dto.maxHeight) ||
      dto.minHeight <= 0 ||
      dto.maxHeight < dto.minHeight
    ) {
      throw new BadRequestException("Invalid height range.");
    }

    // Validate image count.
    if (!files || files.length < 1 || files.length > MAX_IMAGES) {
      throw new BadRequestException(
        `Sale request must have between 1 and ${MAX_IMAGES} images.`,
      );
    }

    // Validate each uploaded image.
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
        throw new BadRequestException(
          "Only JPEG, PNG and WebP images are allowed.",
        );
      }

      if (file.size > MAX_IMAGE_SIZE) {
        throw new BadRequestException("Each image must not exceed 5 MB.");
      }
    }
  }

  // --------------------------------------------------
  // Seller Validation
  // --------------------------------------------------

  private async validateSeller(sellerId: string): Promise<void> {
    if (!(await this.users.active(this.dataSource.manager, sellerId)))
      throw new NotFoundException("Active seller not found");
  }

  // --------------------------------------------------
  // Storage Cleanup
  // --------------------------------------------------

  private async cleanupUploadedImages(storageKeys: string[]): Promise<void> {
    const results = await Promise.allSettled(
      storageKeys.map((key) => this.storageService.delete(key)),
    );

    results.forEach((result, index) => {
      if (result.status === "rejected") {
        this.logger.error(
          `Failed to delete uploaded image: ${storageKeys[index]}`,
          result.reason instanceof Error
            ? result.reason.stack
            : String(result.reason),
        );
      }
    });
  }

  // ==================================================
  // Get My Sale Requests
  // ==================================================

  async getMySaleRequests(sellerId: string) {
    const requests = await this.dataSource
      .getRepository(SaleRequestEntity)
      .find({
        where: { seller: { id: sellerId } },
        relations: { images: true },
        order: { createdAt: "DESC", images: { sortOrder: "ASC" } },
        take: 100,
      });
    const wallet = await this.wallets.balance(sellerId);
    const history = await this.wallets.transactions(sellerId, {
      page: 1,
      size: 100,
    });
    return {
      requests,
      transactions: history.rows,
      balance: wallet.balancePoints,
    };
  }

  // ==================================================
  // 3. Admin: List Sale Requests
  // ==================================================

  async getAdminSaleRequests(params: AdminSaleRequestsQueryDto) {
    const page = params.page ?? 1;
    const size = params.size ?? 20;

    const queryBuilder = this.dataSource
      .getRepository(SaleRequestEntity)
      .createQueryBuilder("saleRequest")
      .leftJoinAndSelect("saleRequest.images", "image")
      .leftJoinAndSelect("saleRequest.seller", "seller");

    // 1. Search by sale request name.
    if (params.q) {
      queryBuilder.andWhere({
        name: ILike(`%${params.q}%`),
      });
    }

    // 2. Filter by status.
    if (params.status) {
      queryBuilder.andWhere("saleRequest.status = :status", {
        status: params.status,
      });
    }

    // 3. Order results.
    queryBuilder
      .orderBy("saleRequest.createdAt", "DESC")
      .addOrderBy("image.sortOrder", "ASC");

    // 4. Pagination.
    const [rows, total] = await queryBuilder
      .skip((page - 1) * size)
      .take(size)
      .getManyAndCount();

    return {
      rows,
      total,
      page,
      pages: Math.ceil(total / size),
      size,
    };
  }

  // ==================================================
  // Admin: Get Sale Request By ID
  // ==================================================

  async getAdminSaleRequestById(
    id: string,
    sellerId?: string,
  ): Promise<SaleRequestEntity> {
    const saleRequest = await this.dataSource
      .getRepository(SaleRequestEntity)
      .findOne({
        where: sellerId ? { id, seller: { id: sellerId } } : { id },
        relations: {
          seller: true,
          images: true,
        },
        order: {
          images: {
            sortOrder: "ASC",
          },
        },
      });

    if (!saleRequest) {
      throw new NotFoundException("Sale request not found.");
    }

    return saleRequest;
  }

  async updateAdminSaleRequest(
    id: string,
    dto: UpdateAdminSaleRequestDto,
    files: Express.Multer.File[] = [],
  ): Promise<SaleRequestEntity> {
    const uploadedKeys: string[] = [];
    let oldImageKeys: string[] = [];
    let updatedRequest!: SaleRequestEntity;

    try {
      // Upload new files before opening the database transaction.
      if (files.length > 0) {
        for (const file of files) {
          const storageKey = await this.storageService.upload(
            file,
            "sale-requests",
          );

          uploadedKeys.push(storageKey);
        }
      }

      await this.dataSource.transaction(async (manager) => {
        const repository = manager.getRepository(SaleRequestEntity);

        // Lock the request to prevent concurrent update/delete operations.
        const saleRequest = await repository
          .createQueryBuilder("saleRequest")
          .leftJoinAndSelect("saleRequest.images", "image")
          .where("saleRequest.id = :id", { id })
          .setLock("pessimistic_write", undefined, ['"saleRequest"'])
          .getOne();

        if (!saleRequest) {
          throw new NotFoundException("Sale request not found.");
        }

        if (saleRequest.status !== SaleRequestStatus.PENDING_REVIEW) {
          throw new ConflictException(
            "Only pending review sale requests can be updated.",
          );
        }

        const nextData = {
          name: dto.name ?? saleRequest.name,
          description:
            dto.description !== undefined
              ? dto.description
              : saleRequest.description,
          condition: dto.condition ?? saleRequest.condition,
          stock: dto.stock ?? saleRequest.stock,
          minAgeMonths: dto.minAge ?? saleRequest.minAgeMonths,
          maxAgeMonths: dto.maxAge ?? saleRequest.maxAgeMonths,
          minHeightCm: dto.minHeight ?? saleRequest.minHeightCm,
          maxHeightCm: dto.maxHeight ?? saleRequest.maxHeightCm,
        };

        // Validate the complete merged entity, not only the submitted fields.
        this.validateSaleRequestData(nextData);

        // Reuse the image completeness rules already applied during creation.
        const imageCount =
          files.length > 0 ? files.length : saleRequest.images.length;

        this.validateSaleRequestImageCount(imageCount);

        Object.assign(saleRequest, nextData);

        if (files.length > 0) {
          oldImageKeys = saleRequest.images.map((image) => image.storageKey);

          await manager.remove(SaleRequestImageEntity, saleRequest.images);

          saleRequest.images = uploadedKeys.map((storageKey, index) =>
            manager.create(SaleRequestImageEntity, {
              storageKey,
              sortOrder: index,
              saleRequest,
            }),
          );
        }

        updatedRequest = await repository.save(saleRequest);
      });
    } catch (error) {
      // Remove newly uploaded files if the database operation failed.
      await this.cleanupUploadedImages(uploadedKeys);
      throw error;
    }

    // The DB transaction has committed. Old files can now be removed.
    if (oldImageKeys.length > 0) {
      await Promise.allSettled(
        oldImageKeys.map((key) => this.storageService.delete(key)),
      );
    }

    return updatedRequest;
  }

  async deleteAdminSaleRequest(id: string): Promise<void> {
    let imageKeys: string[] = [];

    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SaleRequestEntity);

      const saleRequest = await repository
        .createQueryBuilder("saleRequest")
        .leftJoinAndSelect("saleRequest.images", "image")
        .where("saleRequest.id = :id", { id })
        .setLock("pessimistic_write", undefined, ['"saleRequest"'])
        .getOne();

      if (!saleRequest) {
        throw new NotFoundException("Sale request not found.");
      }

      if (saleRequest.status !== SaleRequestStatus.PENDING_REVIEW) {
        throw new ConflictException(
          "Only pending review sale requests can be deleted.",
        );
      }

      imageKeys = saleRequest.images.map((image) => image.storageKey);

      await manager.remove(SaleRequestImageEntity, saleRequest.images);

      await repository.remove(saleRequest);
    });

    // Delete physical files only after the DB transaction commits.
    await Promise.allSettled(
      imageKeys.map((key) => this.storageService.delete(key)),
    );
  }
  private validateSaleRequestData(data: {
    name: string;
    stock: number;
    minAgeMonths: number;
    maxAgeMonths: number;
    minHeightCm: number;
    maxHeightCm: number;
  }): void {
    if (!data.name.trim()) {
      throw new BadRequestException("Product name is required.");
    }

    if (!Number.isInteger(data.stock) || data.stock <= 0) {
      throw new BadRequestException("Stock must be a positive integer.");
    }

    if (data.minAgeMonths < 0 || data.maxAgeMonths < data.minAgeMonths) {
      throw new BadRequestException("Invalid age range.");
    }

    if (data.minHeightCm <= 0 || data.maxHeightCm < data.minHeightCm) {
      throw new BadRequestException("Invalid height range.");
    }
  }
  private validateSaleRequestImageCount(count: number): void {
    if (count < 1 || count > MAX_IMAGES) {
      throw new BadRequestException(
        `Sale request must have between 1 and ${MAX_IMAGES} images.`,
      );
    }
  }

  async approveSaleRequest(
    id: string,
    data: ApproveSaleRequestDto,
  ): Promise<SaleRequestEntity> {
    if (comparePoints(points(data.minPoints), points(data.maxPoints)) > 0) {
      throw new BadRequestException("Invalid estimate range.");
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SaleRequestEntity);

      const saleRequest = await repository
        .createQueryBuilder("saleRequest")
        .leftJoinAndSelect("saleRequest.images", "image")
        .where("saleRequest.id = :id", { id })
        .setLock("pessimistic_write", undefined, ['"saleRequest"'])
        .getOne();

      if (!saleRequest) {
        throw new NotFoundException("Sale request not found.");
      }

      if (saleRequest.status !== SaleRequestStatus.PENDING_REVIEW) {
        throw new ConflictException(
          "Only pending review sale requests can be approved.",
        );
      }

      // Revalidate the complete product data before approval.
      this.validateSaleRequestData({
        name: saleRequest.name,
        stock: saleRequest.stock,
        minAgeMonths: saleRequest.minAgeMonths,
        maxAgeMonths: saleRequest.maxAgeMonths,
        minHeightCm: saleRequest.minHeightCm,
        maxHeightCm: saleRequest.maxHeightCm,
      });

      this.validateSaleRequestImageCount(saleRequest.images.length);

      saleRequest.estimateMinPoints = data.minPoints;
      saleRequest.estimateMaxPoints = data.maxPoints;
      saleRequest.status = SaleRequestStatus.APPROVED;

      return repository.save(saleRequest);
    });
  }

  async rejectSaleRequest(
    id: string,
    data: RejectSaleRequestDto,
  ): Promise<SaleRequestEntity> {
    const reason = data.reason.trim();

    if (!reason || reason.length > 500) {
      throw new BadRequestException("Invalid rejection reason.");
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SaleRequestEntity);

      const saleRequest = await repository
        .createQueryBuilder("saleRequest")
        .where("saleRequest.id = :id", { id })
        .setLock("pessimistic_write", undefined, ['"saleRequest"'])
        .getOne();

      if (!saleRequest) {
        throw new NotFoundException("Sale request not found.");
      }

      if (saleRequest.status !== SaleRequestStatus.PENDING_REVIEW) {
        throw new ConflictException(
          "Only pending review sale requests can be rejected.",
        );
      }

      saleRequest.status = SaleRequestStatus.REJECTED;
      saleRequest.rejectionReason = reason;

      return repository.save(saleRequest);
    });
  }

  async submitSaleDelivery(
    id: string,
    sellerId: string,
    data: SubmitSaleDeliveryDto,
  ): Promise<SaleRequestEntity> {
    const information = data.information.trim();

    if (!information || information.length > 500) {
      throw new BadRequestException("Invalid delivery information.");
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SaleRequestEntity);

      const saleRequest = await repository
        .createQueryBuilder("saleRequest")
        .where("saleRequest.id = :id", { id })
        .andWhere("saleRequest.seller_id = :sellerId", { sellerId })
        .setLock("pessimistic_write", undefined, ['"saleRequest"'])
        .getOne();

      if (!saleRequest) {
        throw new NotFoundException("Sale request not found.");
      }

      if (
        saleRequest.status === SaleRequestStatus.AWAITING_RECEIPT &&
        saleRequest.deliveryMethod === data.method &&
        saleRequest.deliveryInformation === information
      )
        return saleRequest;
      if (saleRequest.status !== SaleRequestStatus.APPROVED) {
        throw new ConflictException(
          "Delivery information can only be submitted for approved sale requests.",
        );
      }

      saleRequest.deliveryMethod = data.method;
      saleRequest.deliveryInformation = information;
      saleRequest.status = SaleRequestStatus.AWAITING_RECEIPT;

      return repository.save(saleRequest);
    });
  }

  async acceptPrice(id: string, sellerId: string, data: AcceptSalePriceDto) {
    if (data.handoverMethod === "home_pickup") {
      if (!data.address || data.pickupPointId)
        throw new BadRequestException("Provide one pickup address");
      return this.submitSaleDelivery(id, sellerId, {
        method: "pickup",
        information: data.address,
      });
    }
    if (!data.pickupPointId || data.address)
      throw new BadRequestException("Choose one drop-off point");
    const [point] = await this.dataSource.query(
      "SELECT address FROM pickup_locations WHERE id=$1 AND is_active",
      [data.pickupPointId],
    );
    if (!point)
      throw new BadRequestException("Choose an active drop-off point");
    return this.submitSaleDelivery(id, sellerId, {
      method: "dropoff",
      information: point.address,
    });
  }

  async rejectPrice(id: string, sellerId: string) {
    return this.dataSource.transaction(async (manager) => {
      const [sale] = await manager.query(
        'SELECT status FROM sale_requests WHERE id=$1 AND seller_id=$2 AND "deletedAt" IS NULL FOR UPDATE',
        [id, sellerId],
      );
      if (!sale) throw new NotFoundException("Sale request not found");
      if (sale.status === "PRICE_REJECTED") return { id, status: sale.status };
      if (sale.status !== "APPROVED")
        throw new ConflictException("Only a pending estimate can be rejected");
      const [updated] = await updateReturning(
        manager,
        `UPDATE sale_requests SET status='PRICE_REJECTED',"updatedAt"=now() WHERE id=$1 RETURNING id,status`,
        [id],
      );
      return updated;
    });
  }

  async history(id: string, sellerId: string) {
    const [sale] = await this.dataSource.query(
      'SELECT id FROM sale_requests WHERE id=$1 AND seller_id=$2 AND "deletedAt" IS NULL',
      [id, sellerId],
    );
    if (!sale) throw new NotFoundException("Sale request not found");
    return this.dataSource.query(
      `SELECT status,details,created_at AS "createdAt" FROM user_workflow_events
       WHERE user_id=$1 AND kind='sale_request' AND reference_id=$2 ORDER BY created_at,id`,
      [sellerId, id],
    );
  }
}
