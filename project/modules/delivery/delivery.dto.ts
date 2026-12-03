import { Transform } from "class-transformer";
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from "class-validator";
import { IsPoints } from "../../common/decimal.js";
import { ListQueryDto } from "../../common/dto/list-query.dto.js";

export const deliveryKinds = [
  "sale_pickup",
  "order_delivery",
  "rental_delivery",
  "rental_return",
] as const;
export type DeliveryKind = (typeof deliveryKinds)[number];
export const deliveryStatuses = [
  "pending",
  "in_progress",
  "completed",
  "refused",
] as const;

export class DeliveryQueryDto extends ListQueryDto {
  @IsOptional()
  @IsIn(deliveryKinds)
  kind?: DeliveryKind;

  @IsOptional()
  @IsIn(deliveryStatuses)
  taskStatus?: (typeof deliveryStatuses)[number];

  @IsOptional()
  @IsIn(["pickup", "dropoff"])
  method?: "pickup" | "dropoff";
}

export class AssignWorkerDto {
  @IsUUID()
  workerId!: string;
}

export class ProvisionDeliveryWorkerDto {
  @IsEmail()
  email!: string;
}

export class ConfirmDeliveryReceiptDto {
  @IsPoints()
  finalPoints!: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Length(1, 500)
  notes?: string;
}

export class RefuseDeliveryReceiptDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Length(1, 500)
  reason!: string;
}
