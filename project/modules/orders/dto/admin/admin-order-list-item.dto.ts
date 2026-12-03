import { OrderStatus } from "../../enums/OrderStatus.enum.js";

export class AdminOrderListItemDto {
  id!: string;

  status!: OrderStatus;

  totalPoints!: string;

  createdAt!: Date;

  itemCount!: number;

  customer!: {
    id: string;
    name: string;
    email: string | null;
    phoneNumber: string | null;
  };

  pickupLocationId!: string | null;
}
