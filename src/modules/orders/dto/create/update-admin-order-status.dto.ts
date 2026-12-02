import { IsEnum, IsIn } from "class-validator";
import { OrderStatus } from "../../enums/OrderStatus.enum.js";

export class UpdateAdminOrderStatusDto {
  @IsEnum(OrderStatus)
  @IsIn([OrderStatus.PENDING, OrderStatus.COMPLETED, OrderStatus.CANCELLED])
  status!: OrderStatus;
}
