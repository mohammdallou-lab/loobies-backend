import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, IsUUID, Length } from "class-validator";

export class AcceptSalePriceDto {
  @IsIn(["home_pickup", "drop_off_point"])
  handoverMethod!: "home_pickup" | "drop_off_point";

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Length(1, 500)
  address?: string;

  @IsOptional()
  @IsUUID()
  pickupPointId?: string;
}

export class PrepareSaleRequestDto {
  @IsIn(["IN_WAREHOUSE", "WASHING", "PHOTOGRAPHED"])
  status!: "IN_WAREHOUSE" | "WASHING" | "PHOTOGRAPHED";
}
