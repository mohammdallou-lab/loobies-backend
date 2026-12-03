import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { OrderStatus } from "../../enums/OrderStatus.enum.js";
import { AdminOrderItemResponseDto } from "./admin-order-item-response.dto.js";

export class OrderBundleSnapshotDto {
  id!: string;
  name!: string;
  chargedPoints!: string;
}
export class OrderPickupActorDto {
  id!: string;
  name!: string;
}
export class AdminOrderDetailsResponseDto {
  @ApiPropertyOptional({ type: () => OrderBundleSnapshotDto, nullable: true })
  bundle?: OrderBundleSnapshotDto | null;
  id!: string;

  status!: OrderStatus;

  totalPoints!: string;

  createdAt!: Date;

  readyAt!: Date | null;

  pickedUpAt!: Date | null;

  idempotencyKey!: string;

  pickupAddressSnapshot!: string;

  pickupLocationId!: string | null;

  customer!: {
    id: string;
    name: string;
    email: string | null;
    phoneNumber: string | null;
  };

  @ApiProperty({ type: () => OrderPickupActorDto, nullable: true })
  pickedUpBy!: OrderPickupActorDto | null;

  quoteId!: string | null;

  items!: AdminOrderItemResponseDto[];
}
