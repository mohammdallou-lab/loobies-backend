import { OrderStatus } from "../../enums/OrderStatus.enum.js";
import { AdminOrderItemResponseDto } from "./admin-order-item-response.dto.js";

export class AdminOrderDetailsResponseDto {
  id!: string;

  status!: OrderStatus;

  totalPoints!: string;

  createdAt!: Date;

  readyAt!: Date | null;

  pickedUpAt!: Date | null;

  idempotencyKey!: string;

  pickupAddressSnapshot!: string;

  pickupLocationId!: string;

  customer!: {
    id: string;
    name: string;
    email: string;
    phoneNumber: string;
  };

  pickedUpBy!: {
    id: string;
    name: string;
  } | null;

  quoteId!: string | null;

  items!: AdminOrderItemResponseDto[];
}
