import { multiplyPoints } from "../../common/decimal.js";
import { Injectable, NotFoundException } from "@nestjs/common";

import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { OrderEntity } from "./entities/order.entity.js";
import { OrderItemEntity } from "./entities/order-item.entity.js";

import { AdminOrdersQueryDto } from "./dto/admin/admin-orders-query.dto.js";
import { AdminOrdersResponseDto } from "./dto/admin/admin-orders-response.dto.js";
import { AdminOrderListItemDto } from "./dto/admin/admin-order-list-item.dto.js";
import { AdminOrderDetailsResponseDto } from "./dto/admin/admin-order-details-response.dto.js";
import { AdminOrderItemResponseDto } from "./dto/admin/admin-order-item-response.dto.js";

import { CreateAdminOrderDto } from "./dto/create/create-admin-order.dto.js";
import { UpdateAdminOrderStatusDto } from "./dto/create/update-admin-order-status.dto.js";
import { AdminOrderProductOptionResponseDto } from "./dto/create/admin-order-product-option-response.dto.js";
import { OrderCheckoutService } from "./order-checkout.service.js";

@Injectable()
export class OrdersService {
  constructor(
    private readonly checkout: OrderCheckoutService,
    @InjectRepository(OrderEntity)
    private readonly orderRepository: Repository<OrderEntity>,

    @InjectRepository(OrderItemEntity)
    private readonly orderItemRepository: Repository<OrderItemEntity>,
  ) {}

  // ==========================================
  // GET ADMIN ORDERS
  // ==========================================

  async getAdminOrders(
    params: AdminOrdersQueryDto,
  ): Promise<AdminOrdersResponseDto> {
    const { q, status, page, size } = params;

    const query = this.orderRepository
      .createQueryBuilder("order")
      .leftJoin("order.user", "user")
      .leftJoin("order.pickupLocation", "pickupLocation")
      .select([
        "order.id",
        "order.status",
        "order.totalPoints",
        "order.createdAt",

        "user.id",
        "user.name",
        "user.email",
        "user.phoneNumber",

        "pickupLocation.id",
      ]);

    // Status filter
    if (status) {
      query.andWhere("order.status = :status", {
        status,
      });
    }

    // Search by order ID or customer information
    const searchTerm = q?.trim();

    if (searchTerm) {
      query.andWhere(
        `(
          CAST(order.id AS TEXT) ILIKE :search
          OR user.name ILIKE :search
          OR user.email ILIKE :search
          OR user.phoneNumber ILIKE :search
        )`,
        {
          search: `%${searchTerm}%`,
        },
      );
    }

    // Pagination
    query
      .orderBy("order.createdAt", "DESC")
      .addOrderBy("order.id", "DESC")
      .skip((page - 1) * size)
      .take(size);

    const [orders, total] = await query.getManyAndCount();

    if (orders.length === 0) {
      return {
        rows: [],
        total,
        page,
        pages: Math.ceil(total / size),
        size,
      };
    }

    // ==========================================
    // Get order item counts in one query
    // ==========================================

    const orderIds = orders.map((order) => order.id);

    const itemCounts = await this.orderItemRepository
      .createQueryBuilder("item")
      .innerJoin("item.order", "itemOrder")
      .select("itemOrder.id", "orderId")
      .addSelect("SUM(item.quantity)", "itemCount")
      .where("itemOrder.id IN (:...orderIds)", {
        orderIds,
      })
      .groupBy("itemOrder.id")
      .getRawMany<{
        orderId: string;
        itemCount: string;
      }>();

    const itemCountMap = new Map<string, number>(
      itemCounts.map((item) => [item.orderId, Number(item.itemCount)]),
    );

    // ==========================================
    // Map entities to response DTO
    // ==========================================

    const rows: AdminOrderListItemDto[] = orders.map((order) => ({
      id: order.id,
      status: order.status,
      totalPoints: order.totalPoints,
      createdAt: order.createdAt,

      itemCount: itemCountMap.get(order.id) ?? 0,

      customer: {
        id: order.user.id,
        name: order.user.name,
        email: order.user.email,
        phoneNumber: order.user.phoneNumber,
      },

      pickupLocationId: order.pickupLocation?.id ?? null,
    }));

    return {
      rows,
      total,
      page,
      pages: Math.ceil(total / size),
      size,
    };
  }

  // ==========================================
  // GET ADMIN ORDER DETAILS
  // ==========================================

  async getAdminOrderById(id: string): Promise<AdminOrderDetailsResponseDto> {
    const order = await this.orderRepository.findOne({
      where: { id },

      relations: {
        user: true,
        pickupLocation: true,
        pickedUpBy: true,
        quote: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Order with ID "${id}" was not found`);
    }

    // ==========================================
    // Load order items
    // ==========================================

    const orderItems = await this.orderItemRepository.find({
      where: {
        order: {
          id: order.id,
        },
      },

      relations: {
        productVariant: true,
      },

      order: {
        id: "ASC",
      },
    });

    // ==========================================
    // Map order items
    // ==========================================

    const items: AdminOrderItemResponseDto[] = orderItems.map((item) => {
      return {
        id: item.id,

        productVariantId: item.productVariant.id,

        productNameSnapshot: item.productNameSnapshot,

        sizeLabelSnapshot: item.sizeLabelSnapshot,

        quantity: item.quantity,

        unitPricePoints: item.unitPricePoints,

        subtotalPoints: multiplyPoints(item.unitPricePoints, item.quantity),
      };
    });

    // ==========================================
    // Build response
    // ==========================================

    const response: AdminOrderDetailsResponseDto = {
      id: order.id,

      status: order.status,

      totalPoints: order.totalPoints,

      createdAt: order.createdAt,

      readyAt: order.readyAt,

      pickedUpAt: order.pickedUpAt,

      idempotencyKey: order.idempotencyKey,

      pickupAddressSnapshot: order.pickupAddressSnapshot,

      pickupLocationId: order.pickupLocation?.id ?? null,

      customer: {
        id: order.user.id,
        name: order.user.name,
        email: order.user.email,
        phoneNumber: order.user.phoneNumber,
      },

      pickedUpBy: order.pickedUpBy
        ? {
            id: order.pickedUpBy.id,
            name: order.pickedUpBy.name,
          }
        : null,

      quoteId: order.quote?.id ?? null,
      bundle: order.bundleId
        ? {
            id: order.bundleId,
            name: order.bundleNameSnapshot!,
            chargedPoints: order.bundlePriceSnapshot!,
          }
        : null,

      items,
    };

    return response;
  }

  // ==========================================
  // GET ADMIN ORDER PRODUCT OPTIONS
  // ==========================================

  async getOrderProductOptions(): Promise<
    AdminOrderProductOptionResponseDto[]
  > {
    return this.checkout.options();
  }

  // ==========================================
  // CREATE ADMIN ORDER
  // ==========================================

  async createAdminOrder(
    _data: CreateAdminOrderDto,
    _idempotencyKey: string,
    actor: string,
  ): Promise<AdminOrderDetailsResponseDto> {
    return this.getAdminOrderById(
      await this.checkout.create(_data, _idempotencyKey, actor),
    );
  }

  // ==========================================
  // UPDATE ADMIN ORDER STATUS
  // ==========================================

  async updateAdminOrder(
    _id: string,
    _data: UpdateAdminOrderStatusDto,
    actor: string,
  ): Promise<AdminOrderDetailsResponseDto> {
    await this.checkout.transition(_id, _data.status, actor);
    return this.getAdminOrderById(_id);
  }

  // ==========================================
  // DELETE ADMIN ORDER
  // ==========================================
}
