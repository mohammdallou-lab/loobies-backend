import { AdminOrderListItemDto } from "./admin-order-list-item.dto.js";

export class AdminOrdersResponseDto {
  rows!: AdminOrderListItemDto[];

  total!: number;

  page!: number;

  pages!: number;

  size!: number;
}
