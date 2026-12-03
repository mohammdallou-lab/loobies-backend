import { Transform } from "class-transformer";
import { IsOptional, IsString, IsUUID, Length } from "class-validator";

export class FulfilmentDestinationDto {
  @IsOptional()
  @IsUUID()
  pickupLocationId?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Length(1, 500)
  deliveryAddress?: string;
}
